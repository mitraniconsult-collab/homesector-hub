"""Synthetic fixtures only. No provider or store credentials required."""
import secrets
from datetime import datetime, timezone
from .adapters import RESULTS, variables
from .engine import Engine

SCENARIOS = RESULTS + ["paid","duplicate","voicemail","uncertain","cancelled","fulfilled","timeout","unknown_eta"]


class Simulator:
    def __init__(self):
        self.orders={}
        self.calls=[]
        self.timeout=False

    def read(self,oid):
        return self.orders[oid]

    def dial(self,cfg,orders,aid):
        self.calls.append(variables(orders))
        if self.timeout:
            raise TimeoutError()
        return "mock_"+aid,"fake"

    def add(self,e,n,case,person,created):
        oid=str(n)
        phone="+359880"+str(person).zfill(6)
        o=dict(id=oid,name="#T"+oid,market="BG",phone=phone,customer=str(person),
               created=created,revision="v1",skip=case in ("cancelled","fulfilled"),optout=False,
               payment="paid" if case=="paid" else "cod",total="79.00",currency="EUR",shipping="Офис на Еконт",
               items=[["panel","Панел Колва",1]],incomplete=False,stock=case!="unavailable_stock",
               eta=None if case=="unknown_eta" else "2099-01-01")
        if case=="second":
            o.update(items=[["panel","Панел Колва",1],["vase","Ваза Лина",2]],total="105.90")
        self.orders[oid]=o
        event=dict(id=n,name=o["name"],source_name="web",test=False,shipping_address={"phone":phone,"country_code":"BG"},
                   customer={"id":person},created_at=datetime.fromtimestamp(created,timezone.utc).isoformat())
        e.enqueue("test-"+oid,event)
        return event


def callback(cid,case,agent=""):
    result={"paid":"confirmed","duplicate":"confirmed","voicemail":"no_answer","uncertain":"confirmed"}.get(case,case)
    action={"duplicate":"Иска само втората поръчка","change_requested":"Желае два панела",
            "cancellation_requested":"Иска отказ","callback_requested":"Иска разговор с Моника след 15 ч."}.get(case,"")
    fields=dict(outcome=result,confidence=0.45 if case=="uncertain" else 0.98,identity_verified=True,
                explicit_confirmation=case!="uncertain",reason={"uncertain":"Неясно „може би“","voicemail":"Гласова поща",
                "paid":"Платена и потвърдена","confirmed":"Потвърдени детайли"}.get(case,action or result),action=action)
    return {"type":"post_call_transcription","data":{"conversation_id":cid,"agent_id":agent,
        "analysis":{"data_collection_results":{k:{"value":v} for k,v in fields.items()}},
        "metadata":{"call_duration_secs":0 if result=="no_answer" else 52}}}


def run(engine,case):
    if engine.mode!="simulation" or case not in SCENARIOS:
        raise ValueError("case")
    # Use a separate, isolated clock and a temporary engine for each run, so tests
    # never change production preferences or consume real budgets.
    from tempfile import TemporaryDirectory
    with TemporaryDirectory() as tmp:
        shop=Simulator()
        now=engine.now()
        e=Engine(tmp+"/sim.db","simulation",engine.secret,shop,shop,lambda:now)
        n=100000+secrets.randbelow(800000)
        with engine.tx() as db:
            cfg,_=engine.settings(db)
        cfg.update(enabled=True,stop=False,markets=["BG"],dry=True)
        e.configure(cfg,0,"sim")
        shop.add(e,n,case,n,now-30)
        if case=="duplicate":
            shop.add(e,n+1,"second",n,now)
        shop.timeout=case=="timeout"
        now+=cfg["delay"]*60
        cid=e.tick()
        if cid:
            event=callback(cid,case,cfg["agent"])
            if case=="duplicate":
                fields=event["data"]["analysis"]["data_collection_results"]
                fields["reason"]["value"]="Клиентът избира само една заявка."
                fields["action"]["value"]=f"Желае само #T{n+1} с двете вази."
            e.finish(event)
        with engine.tx() as db:
            db.execute("attach database ? as fixture",(e.path,))
            for table in ("jobs","attempts","outcomes","human_review","opt_outs","provider_events"):
                db.execute(f"insert into main.{table} select * from fixture.{table}")
            delta=cfg["delay"]*60
            db.execute("update jobs set created=created-?,due=due-? where id in (select id from fixture.jobs)",(delta,delta))
            db.execute("update attempts set started=started-? where id in (select id from fixture.attempts)",(delta,))
            db.execute("update outcomes set finished=finished-? where attempt in (select attempt from fixture.outcomes)",(delta,))
        return str(n)
