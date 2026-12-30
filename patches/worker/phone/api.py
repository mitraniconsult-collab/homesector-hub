import asyncio
import hmac
import json
import logging
import os
import secrets
import sqlite3
import threading
import time
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool
from .adapters import Shopify, Eleven, verify, variables
from .engine import Engine
from .simulation import Simulator, run
from .task_drafts import DraftStore, TaskDraft, TaskConflict, TaskReview

log=logging.getLogger("phone")
mode=os.getenv("PHONE_MODE","simulation")
demo=mode=="simulation" and os.getenv("PHONE_DEMO")=="synthetic-only"
base=Path(os.getenv("PHONE_DIR","/tmp/phone-sim"))
assets=Path(os.getenv("PHONE_ASSETS","public/phone"))
lock=threading.RLock()
buckets={}
sessions={}
service=None


def create_engine(path):
    if mode=="pilot":
        required=("PHONE_WEBHOOK_SECRET","SHOPIFY_CLIENT_ID","SHOPIFY_CLIENT_SECRET","ELEVENLABS_API_KEY","PHONE_API_TOKEN")
        if any(not os.getenv(k) for k in required) or len(os.environ["PHONE_API_TOKEN"])<32:
            raise RuntimeError("Missing pilot secrets")
        if not base.is_absolute() or not os.path.ismount(base) or demo:
            raise RuntimeError("Dedicated mounted disk required")
        return Engine(path,mode,os.environ["PHONE_HMAC_KEY"],Shopify(),Eleven())
    sim=Simulator()
    return Engine(path,mode,secrets.token_hex(32),sim,sim)


async def loop():
    i=0
    while True:
        try:
            if i%360==0:
                await run_in_threadpool(service.purge)
            if mode=="pilot":
                await run_in_threadpool(service.tick)
        except Exception as exc:
            log.error("phone worker %s",type(exc).__name__)
        i+=1
        await asyncio.sleep(10)


@asynccontextmanager
async def lifespan(app):
    global service
    os.umask(0o077)
    base.mkdir(exist_ok=True,parents=True)
    if not demo:
        service=create_engine(base/(mode+".db"))
        task=asyncio.create_task(loop())
    yield
    if not demo:
        task.cancel()


app=FastAPI(lifespan=lifespan,docs_url=None,redoc_url=None,openapi_url=None)


@app.middleware("http")
async def protect(req,call_next):
    if req.url.path!="/health" and req.url.scheme!="https" and req.url.hostname not in ("localhost","127.0.0.1","testserver"):
        return JSONResponse({},400)
    try:
        res=await call_next(req)
    except (ValueError,TypeError,KeyError,AttributeError,OverflowError):
        res=JSONResponse({"error":"Невалидни данни или остаряла версия. Опреснете."},400)
    except LookupError:
        res=JSONResponse({"error":"Несвързан разговор"},409)
    except Exception as exc:
        log.error("phone API %s",type(exc).__name__)
        res=JSONResponse({"error":"Временно недостъпно"},503)
    res.headers["Cache-Control"]="private, no-store"
    res.headers["X-Content-Type-Options"]="nosniff"
    res.headers["Content-Security-Policy"]="default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'"
    return res


def limit(req,scope,max_requests):
    with lock:
        now=int(time.time()//60)
        if buckets.get("minute")!=now:
            buckets.clear()
            buckets["minute"]=now
        k=(req.client.host if req.client else "local",scope)
        buckets[k]=buckets.get(k,0)+1
        if buckets[k]>max_requests or len(buckets)>5000:
            raise HTTPException(429)


async def raw_body(req,cap):
    buf=bytearray()
    async for chunk in req.stream():
        if len(buf)+len(chunk)>cap:
            raise HTTPException(413)
        buf.extend(chunk)
    return bytes(buf)


@app.get("/health")
def health():
    return {"ok":True,"mode":mode,"demo":demo}


@app.post("/hooks/{source}")
async def hooks(source:str,req:Request):
    if demo or mode!="pilot" or source not in ("shopify","eleven"):
        raise HTTPException(404)
    limit(req,source,180)
    raw=await raw_body(req,1024*1024)
    h=req.headers
    if source=="shopify":
        if not verify(raw,h.get("x-shopify-hmac-sha256"),os.getenv("SHOPIFY_CLIENT_SECRET")) or (
            h.get("x-shopify-topic")!="orders/create" or h.get("x-shopify-shop-domain")!=service.shop.store):
            raise HTTPException(401)
        await run_in_threadpool(service.enqueue,h.get("x-shopify-event-id") or h.get("x-shopify-webhook-id"),json.loads(raw))
    else:
        if not verify(raw,h.get("elevenlabs-signature"),os.getenv("PHONE_WEBHOOK_SECRET"),True):
            raise HTTPException(401)
        await run_in_threadpool(service.finish,json.loads(raw))
    return {"ok":True}


def demo_session(token):
    with lock:
        now=time.time()
        for k,(stamp,engine) in list(sessions.items()):
            if now-stamp>3600:
                del sessions[k]
                for suffix in ("","-wal","-shm"):
                    Path(str(engine.path)+suffix).unlink(missing_ok=True)
        if token not in sessions:
            if len(sessions)>=60:
                raise HTTPException(429)
            token=secrets.token_hex(24)
            e=create_engine(base/(token+".db"))
            for case in ("confirmed","no_answer","paid","duplicate","change_requested","unknown_eta"):
                run(e,case)
            sessions[token]=(now,e)
        return token,sessions[token][1]


def review_ready():
    return (not demo and mode == "simulation" and os.getenv("PHONE_TASK_DRAFTS") == "enabled"
            and os.getenv("PHONE_TASK_REVIEW") == "enabled")


def api(e,role,actor,data):
    cmd=data.get("cmd","report")
    oid=str(data.get("id",""))
    value=data.get("value","")
    if cmd!="report":
        if role=="viewer" or data.get("confirm") is not True:
            raise HTTPException(403)
        if cmd in ("settings","cost","reconcile","voice") and role!="admin":
            raise HTTPException(403)
        if cmd=="task_review":
            if not review_ready() or e.mode!="simulation":
                raise HTTPException(404)
            review=TaskReview.model_validate(data)
            try:
                result=DraftStore(base/"task-drafts.db").review(review.id,review.value,actor)
            except TaskConflict:
                raise HTTPException(409)
            if result is None:
                raise HTTPException(404)
        elif cmd=="stop":
            e.halt(actor)
        elif cmd=="settings":
            e.configure(value,data["version"],actor)
        elif cmd=="simulate" and e.mode=="simulation":
            if len(e.report(role)["jobs"])>=150:
                raise HTTPException(429)
            oid=run(e,value)
        elif cmd=="reconcile" and e.mode=="pilot":
            e.reconcile(oid,value,actor)
        elif cmd=="voice" and voice_ready():
            return {"url":Eleven().microphone(),"variables":variables([dict(name="#T1024",items=[["","Ваза Лина",2]],
                    total="39.90",currency="EUR",payment="paid",shipping="Офис на Еконт")])}
        elif cmd in ("close","verdict","delivery","cost","clear","suppress") and not (cmd=="clear" and e.mode=="simulation"):
            e.operate(cmd,oid,value,actor)
        else:
            raise HTTPException(400)
    report=dict(e.report(role),selected=oid,voiceReady=role=="admin" and voice_ready(),demo=demo)
    if review_ready() and e.mode=="simulation" and role in ("operator","admin"):
        report["taskReviewReady"]=True
        try:
            report["taskDrafts"]=DraftStore(base/"task-drafts.db").list_for_review()
        except (OSError, sqlite3.Error):
            report["taskDraftsError"]=True
    return report


def voice_ready():
    return bool(not demo and mode=="simulation" and os.getenv("PHONE_TEST_AGENT") and os.getenv("ELEVENLABS_API_KEY")
                and os.getenv("PHONE_REGION") in ("us","eu"))


@app.api_route("/api/phone",methods=["GET","POST"])
async def control(req:Request):
    limit(req,"control",90)
    token=None
    if demo:
        if req.method=="POST" and (req.headers.get("origin")!=str(req.base_url).rstrip("/") or
                                  req.headers.get("content-type")!="application/json"):
            raise HTTPException(403)
        token,e=await run_in_threadpool(demo_session,req.cookies.get("phone_demo"))
        role,actor="admin","simulation"
    else:
        expected=os.getenv("PHONE_API_TOKEN","")
        if len(expected)<32 or not hmac.compare_digest(req.headers.get("authorization",""),"Bearer "+expected):
            raise HTTPException(401)
        role=req.headers.get("x-phone-role","viewer")
        if role not in ("viewer","operator","admin"):
            raise HTTPException(403)
        actor=req.headers.get("x-phone-actor","hub")[:32]
        e=service
    data=json.loads(await raw_body(req,8192)) if req.method=="POST" else {}
    if data.get("cmd")=="voice":
        limit(req,"voice",3)
    response=JSONResponse(await run_in_threadpool(api,e,role,actor,data))
    if token:
        response.set_cookie("phone_demo",token,httponly=True,secure=req.url.scheme=="https",samesite="strict",max_age=3600)
    return response


def draft_access(req):
    # Separate scope from PHONE_API_TOKEN. Disabled by default, including public demo and pilot.
    if demo or mode != "simulation" or os.getenv("PHONE_TASK_DRAFTS") != "enabled":
        raise HTTPException(404)
    token = os.getenv("PHONE_TASK_TOKEN", "")
    if len(token) < 32 or token == os.getenv("PHONE_API_TOKEN") or not hmac.compare_digest(
            req.headers.get("authorization", ""), "Bearer " + token):
        raise HTTPException(401)
    limit(req, "task_drafts", 20)
    return DraftStore(base / "task-drafts.db")


@app.post("/api/phone/tasks/drafts")
async def create_task_draft(req: Request):
    store = draft_access(req)
    if req.headers.get("content-type", "").split(";", 1)[0].strip() != "application/json":
        raise HTTPException(415)
    draft = TaskDraft.model_validate_json(await raw_body(req, 2048))
    try:
        return await run_in_threadpool(store.create, draft)
    except TaskConflict:
        raise HTTPException(409)
    except OverflowError:
        raise HTTPException(429)


@app.get("/api/phone/tasks/drafts/{task_id}")
async def get_task_draft(task_id: str, req: Request):
    store = draft_access(req)
    result = await run_in_threadpool(store.get, task_id)
    if not result:
        raise HTTPException(404)
    return result


if demo:
    app.mount("/phone",StaticFiles(directory=assets),name="assets")

    @app.get("/",response_class=HTMLResponse)
    def home():
        return """<!doctype html><html lang="bg"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
        <title>Homesector Hub · Тестова среда</title><link rel="stylesheet" href="/phone/ui.css">
        <body class="hs-demo"><header>Homesector <span>Hub</span> &nbsp; / &nbsp; Тестова среда</header>
        <main><hs-phone></hs-phone></main><script type="module" src="/phone/ui.js"></script></body></html>"""
