import json
import os
import re
import secrets
import sqlite3
import time
from contextlib import contextmanager
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from .adapters import MARKETS, RESULTS, digest, extract, normalize


class Settings(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    enabled: bool = False
    stop: bool = True
    dry: bool = True
    markets: list[Literal["BG","GR","RO","HU"]] = Field(default_factory=list,max_length=4)
    start: int = Field(default=10,ge=9,le=18)
    end: int = Field(default=18,ge=10,le=20)
    delay: int = Field(default=7,ge=5,le=60)
    attempts: int = Field(default=1,ge=1,le=2)
    interval: int = Field(default=180,ge=120,le=720)
    minutes: int = Field(default=0,ge=0,le=600)
    dollars: int = Field(default=0,ge=0,le=500)
    provider: Literal["twilio","sip-trunk"] = "twilio"
    number: str = Field(default="",pattern=r"^[a-zA-Z0-9_-]{0,100}$")
    agent: str = Field(default="",pattern=r"^[a-zA-Z0-9_-]{0,100}$")
    voice: str = Field(default="",pattern=r"^[a-zA-Z0-9_-]{0,100}$")
    allow: list[str] = Field(default_factory=list,max_length=30)
    manual_seconds: int = Field(default=0,ge=0,le=1800)


def local(ts, market="BG"):
    return datetime.fromtimestamp(ts,ZoneInfo(MARKETS[market][2]))


def eligible(body):
    return body.get("source_name")=="web" and body.get("test") is False and not (
        body.get("cancelled_at") or body.get("closed_at") or body.get("fulfillments")
        or body.get("fulfillment_status") not in (None,"unfulfilled"))


def key():
    return secrets.token_hex(16)


class Engine:
    def __init__(self, path, mode, secret, shop, provider, clock=time.time):
        self.path,self.mode,self.secret,self.shop,self.provider,self.clock = path,mode,secret,shop,provider,clock
        if mode not in ("simulation","pilot") or len(secret)<32:
            raise ValueError("configuration")
        with self.tx() as db:
            if db.execute("pragma user_version").fetchone()[0]==0:
                db.executescript(Path(__file__).with_name("001.sql").read_text())
                db.execute("BEGIN IMMEDIATE")
            if db.execute("pragma user_version").fetchone()[0]!=1:
                raise ValueError("schema")
            db.execute("insert or ignore into configuration values(1,?,?,0)",(mode,Settings().model_dump_json()))
            if db.execute("select mode from configuration").fetchone()[0]!=mode:
                raise ValueError("environment mismatch")

    @contextmanager
    def tx(self):
        db = sqlite3.connect(self.path,timeout=4,isolation_level=None)
        db.row_factory = sqlite3.Row
        try:
            db.execute("pragma foreign_keys=on")
            db.execute("begin immediate")
            yield db
            db.commit()
        except BaseException:
            db.rollback()
            raise
        finally:
            db.close()

    def now(self):
        return int(self.clock())

    def hash(self, val):
        return digest(self.secret,val.encode()).hex() if val else ""

    def audit(self, db, actor, action, target=""):
        db.execute("insert into audit values(?,?,?,?)",(self.now(),actor,action,target))

    def settings(self, db):
        r=db.execute("select * from configuration").fetchone()
        return json.loads(r["settings"]),r["version"]

    def configure(self, cfg, version, actor):
        c=Settings.model_validate(cfg)
        if c.start>=c.end or any(not p or normalize(p,"BG")!=p for p in c.allow):
            raise ValueError("settings")
        if self.mode=="simulation" and (not c.dry or c.allow):
            raise ValueError("isolation")
        with self.tx() as db:
            if not db.execute("update configuration set settings=?,version=version+1 where version=?",
                              (c.model_dump_json(),version)).rowcount:
                raise ValueError("conflict")
            self.audit(db,actor,"settings")

    def halt(self, actor):
        with self.tx() as db:
            cfg,_=self.settings(db)
            cfg.update(stop=True,enabled=False)
            db.execute("update configuration set settings=?,version=version+1",(json.dumps(cfg),))
            self.audit(db,actor,"stop")

    def enqueue(self, event, body):
        oid=str(body["id"])
        if not re.fullmatch(r"[1-9][0-9]{0,19}",oid) or not re.fullmatch(r"[\w-]{1,128}",event):
            raise ValueError("id")
        if not eligible(body) or {t.strip().lower() for t in (body.get("tags") or "").split(",")} & {"no-call","phone-opt-out","opt-out"}:
            return False
        address=body.get("shipping_address") or {}
        market=address.get("country_code")
        if market not in MARKETS:
            return False
        phone=normalize(address.get("phone") or body.get("phone"),market)
        customer=str((body.get("customer") or {}).get("id") or "")
        created=int(datetime.fromisoformat(body["created_at"]).timestamp())
        now=self.now()
        if not -120<=now-created<=86400:
            return False
        with self.tx() as db:
            cfg,_=self.settings(db)
            if not db.execute("insert or ignore into provider_events values(?,?)",("shop:"+event,now)).rowcount:
                return False
            contact=self.hash(phone)
            if db.execute("select 1 from opt_outs where contact=?",(contact,)).fetchone():
                return False
            snap=json.dumps({"name":str(body.get("name") or oid)[:40],"mask":"•••• "+phone[-3:] if phone else "—"})
            return bool(db.execute("""insert or ignore into jobs(id,created,due,market,contact,customer,snapshot,state)
                values(?,?,?,?,?,?,?,'queued')""",(oid,created,now+cfg["delay"]*60,market,contact,
                self.hash(customer),snap)).rowcount)

    def review(self,db,oid,reason):
        db.execute("update jobs set state='review',reason=?,claim=null where id=?",(reason,oid))
        db.execute("insert or replace into human_review(job,opened) values(?,?)",(oid,self.now()))

    def claim(self):
        now=self.now()
        with self.tx() as db:
            db.execute("update jobs set state='queued',claim=null where state='reading' and lease<?",(now,))
            for r in db.execute("select * from attempts where state in ('active','sending') and started<?",(now-600,)).fetchall():
                self.unknown(db,r["id"])
            cfg,v=self.settings(db)
            if cfg["stop"] or not cfg["enabled"] or not cfg["markets"]:
                return
            if db.execute("select 1 from attempts where state in ('sending','active','unknown')").fetchone():
                return
            if db.execute("select 1 from jobs where state='reading'").fetchone():
                return
            for row in db.execute("select * from jobs where state='queued' and due<=? order by created",(now,)).fetchall():
                if row["market"] not in cfg["markets"]:
                    continue
                if now-row["created"]>86400 or row["tries"]>=cfg["attempts"]:
                    self.review(db,row["id"],"Изтекъл срок или достигнат лимит")
                    continue
                here=local(now,row["market"])
                if self.mode=="pilot" and (here.weekday()>4 or not cfg["start"]<=here.hour<cfg["end"]):
                    continue
                group=db.execute("""select * from jobs where state='queued' and market=? and
                    (id=? or (contact=? and contact<>'')) and abs(created-?)<=1800 order by created""",
                    (row["market"],row["id"],row["contact"],row["created"])).fetchall()
                if not group or any(r["due"]>now for r in group):
                    continue
                if len(group)>2 or (len(group)>1 and (not row["customer"] or len({r["customer"] for r in group})>1)):
                    for r in group:
                        self.review(db,r["id"],"Споделен номер или повече от две заявки")
                    continue
                # No cross-customer grouping. Different numbers for one customer also need review.
                if row["customer"] and db.execute("""select 1 from jobs where customer=? and contact<>?
                    and abs(created-?)<=1800 and state not in ('skipped','closed')""",
                    (row["customer"],row["contact"],row["created"])).fetchone():
                    self.review(db,row["id"],"Един клиент с различни номера")
                    continue
                token=key()
                db.executemany("update jobs set state='reading',claim=?,lease=? where id=?",
                               [(token,now+90,r["id"]) for r in group])
                return group,token,v


    def tick(self):
        claimed=self.claim()
        if not claimed:
            return
        group,token,version=claimed
        try:
            orders=[self.shop.read(r["id"]) for r in group]
        except Exception:
            with self.tx() as db:
                for r in db.execute("select * from jobs where claim=?",(token,)).fetchall():
                    db.execute("update jobs set claim=null,errors=errors+1,state=?,due=?,reason='Shopify' where id=?",
                               ("dead" if r["errors"]>=4 else "queued", self.now()+60*2**r["errors"],r["id"]))
            return
        now=self.now()
        with self.tx() as db:
            cfg,v=self.settings(db)
            if db.execute("select count(*) from jobs where claim=? and lease>?",(token,now)).fetchone()[0]!=len(group):
                return
            db.execute("update jobs set state='queued',claim=null where claim=?",(token,))
            if v!=version or cfg["stop"] or not cfg["enabled"] or now>group[0]["created"]+86400:
                return
            for row,o in zip(group,orders):
                oid=row["id"]
                if o.get("skip") or o.get("optout") or db.execute("select 1 from opt_outs where contact=?",(row["contact"],)).fetchone():
                    db.execute("update jobs set state='skipped',reason='Изключена' where id=?",(oid,))
                    continue
                contact=self.hash(o["phone"])
                if (not contact or contact!=row["contact"] or o["market"]!=row["market"] or o["id"]!=oid
                    or self.hash((o["customer"] or "").split("/")[-1])!=row["customer"]):
                    self.review(db,oid,"Контактът е променен или невалиден")
                    continue
                snap={k:o[k] for k in ("name","total","currency","payment","shipping","items","revision")}
                snap["mask"]="•••• "+o["phone"][-3:]
                fingerprint=self.hash(json.dumps(snap,sort_keys=True))
                db.execute("update jobs set snapshot=?,fingerprint=? where id=?",(json.dumps(snap),fingerprint,oid))
                if row["fingerprint"] and fingerprint!=row["fingerprint"]:
                    self.review(db,oid,"Поръчката е редактирана")
                    continue
                if (not o["payment"] or not o["shipping"] or o["incomplete"] or not 1<=len(o["items"])<=6
                    or o["currency"]!=MARKETS[o["market"]][1] or not re.fullmatch(r"\d{1,8}(\.\d{1,2})?",o["total"])):
                    self.review(db,oid,"Проверете плащането, валутата, доставката и артикулите")
                    continue
                clearance=db.execute("select eta from clearance where job=? and revision=? and expires>?",
                                     (oid,o["revision"],now)).fetchone()
                try:
                    valid=date.fromisoformat(clearance[0] if clearance else o["eta"])>=local(now,o["market"]).date()
                except (TypeError,ValueError):
                    valid=False
                if not valid or not (clearance or o["stock"]):
                    self.review(db,oid,"unavailable_stock" if not (o["stock"] or clearance) else "unknown_eta")
                    continue
                db.execute("update jobs set state='ready' where id=?",(oid,))
            ids=[r["id"] for r in group]
            ready=[oid for oid in ids if db.execute("select state from jobs where id=?",(oid,)).fetchone()[0]=="ready"]
            contact=group[0]["contact"]
            recent=db.execute("select 1 from attempts where contact=? and started>?",(contact,now-7200)).fetchone()
            late=db.execute("""select 1 from jobs where contact=? and state='queued'
                and abs(created-?)<=1800""",(contact,group[0]["created"])).fetchone()
            if len(ready)!=len(group) or recent or late:
                for oid in ready:
                    self.review(db,oid,"Друга поръчка или скорошен разговор")
                return
            if len(group)==2:
                overlap={i[0] for i in orders[0]["items"] if i[0]} & {i[0] for i in orders[1]["items"]}
                if not overlap and abs(group[0]["created"]-group[1]["created"])>600:
                    for oid in ids:
                        self.review(db,oid,"Различни артикули извън 10-минутния прозорец")
                    return
            day=local(now).date().isoformat()
            if self.mode=="pilot":
                if cfg["dry"]:
                    for oid in ids:
                        self.review(db,oid,"Dry run")
                    return
                if not self.permitted(cfg,orders[0],now):
                    for oid in ids:
                        self.review(db,oid,"Блокирано от правилата за пилота")
                    return
            reserved=int(os.getenv("PHONE_MAX_CALL_MICROS","0")) if self.mode=="pilot" else 0
            seconds,cost=db.execute("""select coalesce(sum(coalesce(seconds,180)),0),
                coalesce(sum(coalesce(actual_micros,reserved)),0) from attempts left join cost_events on attempt=id
                where day=?""",(day,)).fetchone()
            if self.mode=="pilot" and (seconds+180>cfg["minutes"]*60 or reserved<=0 or cost+reserved>cfg["dollars"]*1000000):
                for oid in ids:
                    self.review(db,oid,"Дневен лимит")
                return
            aid=key()
            db.execute("""insert into attempts(id,orders,contact,started,state,reserved,provider,day,agent)
                values(?,?,?,?,'sending',?,?,?,?)""",(aid,json.dumps(ids),contact,now,reserved,
                "simulation" if self.mode=="simulation" else cfg["provider"],day,cfg["agent"]))
            db.executemany("update jobs set state='sending',attempt=?,tries=tries+1 where id=?",[(aid,i) for i in ids])
        # Commit intent before network I/O. A lost acknowledgement must never cause another POST.
        try:
            with self.tx() as db:
                latest,seq=self.settings(db)
                if (seq!=version or latest["stop"] or self.now()-now>10 or
                    db.execute("select 1 from opt_outs where contact=?",(contact,)).fetchone()):
                    db.execute("update attempts set state='blocked',seconds=0,reserved=0 where id=?",(aid,))
                    for oid in ids:
                        self.review(db,oid,"Спряно преди набиране")
                    return
            conversation,carrier=self.provider.dial(cfg,orders,aid)
            with self.tx() as db:
                db.execute("update attempts set state='active',conversation=?,carrier=? where id=? and state='sending'",
                           (conversation,carrier,aid))
                db.execute("update jobs set state='active' where attempt=? and state='sending'",(aid,))
            return conversation
        except Exception:
            with self.tx() as db:
                self.unknown(db,aid)

    def permitted(self,cfg,o,now):
        localtime=local(now,o["market"])
        return (os.getenv("PHONE_RELEASE")=="approved-bg-pilot" and o["market"]=="BG"
                and o["phone"] in cfg["allow"] and o["phone"] in os.getenv("PHONE_APPROVED_NUMBERS","").split(",")
                and all(cfg[k] and cfg[k]==os.getenv("PHONE_"+k.upper()) for k in ("agent","number","provider","voice"))
                and localtime.weekday()<5 and cfg["start"]<=localtime.hour<cfg["end"])

    def unknown(self,db,aid):
        if db.execute("update attempts set state='unknown' where id=? and state in ('active','sending')",(aid,)).rowcount:
            db.execute("update jobs set state='unknown',reason='Сверете с оператора' where attempt=?",(aid,))

    def finish(self,event):
        d=event["data"]
        cid=d["conversation_id"]
        result,confidence,reason,action,seconds=extract(event)
        now=self.now()
        with self.tx() as db:
            a=db.execute("select * from attempts where conversation=?",(cid,)).fetchone()
            if not a or d.get("agent_id")!=a["agent"]:
                raise LookupError("unmatched")
            if a["state"]=="done":
                return False
            if a["state"] not in ("active","unknown"):
                raise ValueError("state")
            db.execute("insert into provider_events values(?,?)",("el:"+cid,now))
            cfg,_=self.settings(db)
            if result=="opt_out":
                db.execute("insert or ignore into opt_outs values(?,?)",(a["contact"],now))
                db.execute("update jobs set state='skipped' where contact=? and state='queued'",(a["contact"],))
            if result=="wrong_number":
                for pending in db.execute("select id from jobs where contact=? and state='queued'",(a["contact"],)).fetchall():
                    self.review(db,pending["id"],"wrong_number")
            if len(json.loads(a["orders"]))>1 and result=="confirmed":
                result="duplicate_review"
            db.execute("update attempts set state='done',seconds=? where id=?",(seconds,a["id"]))
            db.execute("insert into outcomes values(?,?,?,?,?,?,?)",(a["id"],a["orders"],result,confidence,reason,action,now))
            for r in db.execute("select * from jobs where attempt=?",(a["id"],)).fetchall():
                if result=="no_answer" and r["tries"]<cfg["attempts"]:
                    db.execute("update jobs set state='queued',reason=?,due=? where id=?",(result,now+cfg["interval"]*60,r["id"]))
                elif result in ("confirmed","opt_out","no_answer"):
                    db.execute("update jobs set state=?,reason=? where id=?",(result,reason,r["id"]))
                else:
                    self.review(db,r["id"],result)
            return True

    def reconcile(self,aid,cid,actor):
        data=self.provider.get(cid)
        if data.get("conversation_id")!=cid or data.get("status")!="done":
            raise ValueError("incomplete")
        with self.tx() as db:
            a=db.execute("select * from attempts where id=? and state in ('unknown','active')",(aid,)).fetchone()
            if not a or data.get("agent_id")!=a["agent"] or (cid!=a["conversation"] and
                (a["conversation"] or data.get("user_id")!=aid)):
                raise ValueError("mismatch")
            db.execute("update attempts set conversation=? where id=?",(cid,aid))
            self.audit(db,actor,"reconcile",aid)
        return self.finish({"type":"post_call_transcription","data":data})


    def operate(self,cmd,oid,value,actor):
        with self.tx() as db:
            now=self.now()
            j=db.execute("select * from jobs where id=?",(oid,)).fetchone()
            if not j:
                raise ValueError("job")
            if cmd=="suppress" and j["contact"]:
                db.execute("insert or ignore into opt_outs values(?,?)",(j["contact"],now))
                db.execute("update jobs set state='skipped',reason='opt_out' where contact=? and state in ('queued','reading')",(j["contact"],))
            elif cmd=="clear" and j["state"]=="review" and j["reason"] in ("unknown_eta","unavailable_stock"):
                if not 0<=(date.fromisoformat(value)-local(now,j["market"]).date()).days<=90:
                    raise ValueError("date")
                db.execute("insert or replace into clearance values(?,?,?,?)",(oid,json.loads(j["snapshot"])["revision"],value,now+3600))
                db.execute("update jobs set state='queued',due=?,reason='' where id=?",(now,oid))
                db.execute("delete from human_review where job=?",(oid,))
            elif cmd=="close" and j["state"] in ("review","dead","queued","no_answer"):
                db.execute("update jobs set state='closed' where id=?",(oid,))
                db.execute("insert or ignore into human_review(job,opened) values(?,?)",(oid,now))
                db.execute("update human_review set closed=? where job=?",(now,oid))
            elif cmd=="cost" and j["attempt"] and self.mode=="pilot" and re.fullmatch(r"[0-9]{1,3}(\.[0-9]{1,6})?",value):
                db.execute("insert or replace into cost_events values(?,?,?)",(j["attempt"],round(float(value)*1e6),now))
            elif cmd=="verdict" and value in RESULTS and j["attempt"]:
                db.execute("insert or ignore into human_review(job,opened) values(?,?)",(oid,now))
                db.execute("update human_review set verdict=? where job=?",(value,oid))
            elif cmd=="delivery" and value in ("delivered","returned","refused"):
                db.execute("insert or ignore into human_review(job,opened) values(?,?)",(oid,now))
                db.execute("update human_review set delivery=? where job=?",(value,oid))
            else:
                raise ValueError("action")
            self.audit(db,actor,cmd,oid)

    def report(self,role):
        with self.tx() as db:
            cfg,version=self.settings(db)
            if role!="admin":
                cfg["allow"]= []
            day=local(self.now()).date().isoformat()
            calls=[dict(a) for a in db.execute("""select a.id,a.started,a.orders,a.state,a.seconds,a.day,a.conversation,
                o.result,o.reason,o.confidence,o.action,o.finished,c.actual_micros from attempts a
                left join outcomes o on a.id=o.attempt left join cost_events c on c.attempt=a.id order by started desc""")]
            history={}
            for a in calls:
                a["orders"]=json.loads(a["orders"])
                if role=="viewer":
                    for k in ("action","reason","conversation"):
                        a.pop(k,None)
                for oid in a["orders"]:
                    history.setdefault(oid,[]).append(a)
            jobs=[]
            for j in db.execute("""select id,created,due,market,state,tries,reason,snapshot,h.verdict,h.delivery
                from jobs left join human_review h on h.job=id order by created desc,id desc"""):
                job=dict(j)
                job.update(json.loads(job.pop("snapshot")),history=history.get(j["id"],[]),today=local(j["created"]).date().isoformat()==day)
                jobs.append(job)
            todays=[c for c in calls if c["day"]==day and c["state"]!="blocked"]
            billed=[c["actual_micros"] for c in todays if c["actual_micros"] is not None]
            return dict(settings=cfg,version=version,jobs=jobs,role=role,mode=self.mode,day=day,
                        shop=getattr(self.shop,"store",None),seconds=sum(c["seconds"] or 0 for c in todays),
                        actual=sum(billed)/1e6 if len(billed)==len(todays) else None,
                        calls=len(todays),connected=sum(bool(c["seconds"]) for c in todays))

    def purge(self):
        cutoff=self.now()-30*86400
        with self.tx() as db:
            for table,column in (("cost_events","recorded"),("audit","at"),("provider_events","received"),("outcomes","finished")):
                db.execute(f"delete from {table} where {column}<?",(cutoff,))
            db.execute("delete from attempts where started<? and state in ('done','blocked')",(cutoff,))
            db.execute("delete from jobs where created<? and state not in ('active','sending','unknown','reading')",(cutoff,))
