from __future__ import annotations
from datetime import datetime
from pathlib import Path
import os, subprocess, sys, threading
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from job_store import STORE
from report_store import snapshot, save_reports
from task_registry import TASKS, TASK_ALIASES
from logistics.logistics import build_logistics_report

BASE=Path(__file__).resolve().parent
EASYREA_DIR=BASE/"easyrea"
TOKEN=os.environ.get("HUB_WORKER_TOKEN","")
app=FastAPI(title="Homesector Hub Worker",version="0.1.0")

def auth(authorization: str | None):
    if not TOKEN: raise HTTPException(503,"HUB_WORKER_TOKEN is not configured")
    if authorization != f"Bearer {TOKEN}": raise HTTPException(401,"Unauthorized")

def config_from_env():
    keys=["EASYREA_LOGIN","EASYREA_PASSWORD","SHOPIFY_STORE","SHOPIFY_CLIENT_ID","SHOPIFY_CLIENT_SECRET","SHOPIFY_LOCATION_ID","ANTHROPIC_API_KEY","SPEEDY_USERNAME","SPEEDY_PASSWORD","ECONT_USERNAME","ECONT_PASSWORD","SAMEDAY_USERNAME","SAMEDAY_PASSWORD"]
    return {k:os.environ.get(k,"") for k in keys}

class RunRequest(BaseModel):
    task: str
    mode: str = Field(default="dry", pattern="^(dry|real)$")
    batch_size: int = Field(default=500, ge=1, le=10000)
    batch_number: int = Field(default=1, ge=1, le=10000)
    ai_provider: str = Field(default="auto", pattern="^(auto|claude|openai)$")
    ai_preview: bool = False
    refresh_catalog: bool = False
    repair_product_ids: list[str] = Field(default_factory=list,max_length=100)

class LogisticsRequest(BaseModel):
    days: int = Field(default=30, ge=1, le=365)

class EmagMatchRequest(BaseModel):
    eans: list[str] = Field(min_length=1, max_length=40)

@app.post('/emag/match')
def emag_match(req: EmagMatchRequest, authorization: str | None = Header(default=None)):
    """Read-only Shopify EAN lookup. Never modifies variants or eMAG offers."""
    auth(authorization)
    import re, requests
    eans = list(dict.fromkeys(req.eans))
    if any(not re.fullmatch(r'[0-9]{8,14}', x) for x in eans):
        raise HTTPException(400, 'Невалиден EAN')
    cfg = config_from_env()
    if any(not cfg.get(k) for k in ('SHOPIFY_STORE', 'SHOPIFY_CLIENT_ID', 'SHOPIFY_CLIENT_SECRET')):
        raise HTTPException(503, 'Shopify връзката на Worker не е конфигурирана')
    try:
        store = cfg['SHOPIFY_STORE']
        token_response = requests.post(f'https://{store}/admin/oauth/access_token',
            json={'grant_type':'client_credentials','client_id':cfg['SHOPIFY_CLIENT_ID'],
                  'client_secret':cfg['SHOPIFY_CLIENT_SECRET']}, timeout=25)
        token_response.raise_for_status()
        token = token_response.json()['access_token']
        query = '''query ($search:String!) { productVariants(first:100,query:$search) {
          nodes { id sku barcode product { status title } }
          pageInfo { hasNextPage } } }'''
        search = ' OR '.join(f'barcode:{ean}' for ean in eans)
        response = requests.post(f'https://{store}/admin/api/2026-04/graphql.json',
            json={'query':query,'variables':{'search':search}},
            headers={'X-Shopify-Access-Token':token}, timeout=45)
        response.raise_for_status()
        result = response.json()
        if result.get('errors') or not result.get('data',{}).get('productVariants'):
            raise ValueError('Shopify GraphQL не върна валиден резултат')
        variants = result['data']['productVariants']
        if variants['pageInfo']['hasNextPage']:
            raise ValueError('Твърде много съвпадения в една група; намалете размера')
        requested = set(eans)
        matches = [{'ean':v['barcode'], 'shopify_id':v['id'], 'sku':v['sku'] or '',
                    'status':v['product']['status'], 'title':v['product']['title']}
                   for v in variants['nodes'] if v.get('barcode') in requested]
        return {'matches':matches}
    except (requests.RequestException, KeyError, ValueError) as exc:
        raise HTTPException(502, f'Проверката в Shopify не успя: {type(exc).__name__}')

@app.get("/health")
def health(authorization: str | None = Header(default=None)):
    auth(authorization); return {"ok":True,"tasks":len(TASKS),"cost_sync_version":1,"stock_sync_version":2,"stock_sync_review_guard_version":2,"reports_version":1,"import_version":5,"order_skus_version":1,"carton_report_version":1,"image_jobs_version":2,"image_jobs_vendor_filter":True,"image_jobs_diagnostics_version":1,"image_jobs_statuses":["ACTIVE","DRAFT","ARCHIVED"],"ai_available":{"claude":bool(os.environ.get("ANTHROPIC_API_KEY")),"openai":bool(os.environ.get("OPENAI_API_KEY"))},"time":datetime.now().astimezone().isoformat(timespec="seconds")}

@app.get("/jobs")
def jobs(authorization: str | None = Header(default=None)):
    auth(authorization); return {"jobs":STORE.list()}

@app.get("/jobs/{job_id}")
def job(job_id:str, authorization: str | None = Header(default=None)):
    auth(authorization); j=STORE.get(job_id)
    if not j: raise HTTPException(404,"Job not found")
    return {"job":j.to_dict()}

@app.post("/jobs/run")
def run_job(req:RunRequest, authorization: str | None = Header(default=None)):
    auth(authorization)
    req.task = TASK_ALIASES.get(req.task, req.task)
    if req.task not in TASKS: raise HTTPException(400,"Unknown task")
    if req.repair_product_ids and (req.task!='import_products.py' or any(not __import__('re').fullmatch(r'gid://shopify/Product/[0-9]+',i) for i in req.repair_product_ids)):raise HTTPException(400,'Невалидни продуктови ID за обновяване')
    meta=TASKS[req.task]
    if req.task=="export_carton_quantities.py": req.mode="dry"
    if req.task=="import_products.py" and (req.mode=="real" or req.ai_preview):
        provider=req.ai_provider if req.ai_provider!="auto" else os.environ.get("PRODUCT_AI_PROVIDER","claude").lower()
        if provider=="auto":provider="claude" if os.environ.get("ANTHROPIC_API_KEY") else "openai"
        key="ANTHROPIC_API_KEY" if provider=="claude" else "OPENAI_API_KEY"
        if provider not in ("claude","openai") or not os.environ.get(key):raise HTTPException(503,f"Липсва {key} в Render Worker за избрания AI доставчик")
    job=STORE.create_if_idle(req.task)
    if job is None: raise HTTPException(409,"Тази задача вече се изпълнява")
    def worker():
        STORE.mutate(job.id,status="running",started_at=datetime.now().astimezone().isoformat(timespec="seconds"))
        args=[sys.executable,str(EASYREA_DIR/req.task)]
        if meta["dry_run"]: args.append("--dry-run" if req.mode=="dry" else "--real-run")
        if meta["batch"]: args += ["--batch-size",str(req.batch_size),"--batch-number",str(req.batch_number)]
        env=os.environ.copy(); env["PYTHONUNBUFFERED"]="1"
        env["IMPORT_REPAIR_IDS"]=__import__("json").dumps(req.repair_product_ids)
        env["IMPORT_AI_PROVIDER"]=req.ai_provider
        env["IMPORT_AI_PREVIEW"]="1" if req.mode=="dry" and req.ai_preview else "0"
        env["IMPORT_REFRESH_CATALOG"]="1" if req.refresh_catalog else "0"
        report_dir=BASE/"reports"/job.id
        report_dir.mkdir(parents=True,exist_ok=True)
        env["HUB_REPORT_DIR"]=str(report_dir)
        before=snapshot(report_dir)
        try:
            p=subprocess.Popen(args,cwd=str(EASYREA_DIR),env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,bufsize=1)
            chunks=[]
            assert p.stdout is not None
            for line in p.stdout:
                chunks.append(line)
                STORE.mutate(job.id,log="".join(chunks)[-100000:])
            rc=p.wait()
            status="success" if rc==0 else "failed"
            try:
                STORE.mutate(job.id,reports=save_reports(report_dir,before,job.id,req.task,req.mode,status))
            except Exception as e:
                STORE.mutate(job.id,report_error=str(e))
            STORE.mutate(job.id,status=status,return_code=rc,finished_at=datetime.now().astimezone().isoformat(timespec="seconds"))
        except Exception as e:
            STORE.mutate(job.id,status="failed",log=f"{type(e).__name__}: {e}",finished_at=datetime.now().astimezone().isoformat(timespec="seconds"))
    threading.Thread(target=worker,daemon=True).start()
    return {"job":job.to_dict()}

@app.post("/logistics/report")
def logistics(req:LogisticsRequest, authorization: str | None = Header(default=None)):
    auth(authorization); return build_logistics_report(config_from_env(),days=req.days)


# Durable image jobs are separate from the legacy in-memory subprocess jobs.
from image_jobs import IMAGE_JOBS, Conflict
from fastapi.responses import Response

class ImageRunRequest(BaseModel):
    mode: str = Field(default="dry", pattern="^(dry|real)$")
    limit: int = Field(default=100, ge=1, le=5000)
    collection_id: str = Field(default="", pattern="^([0-9]+)?$")
    vendor: str = Field(default="", max_length=100)

@app.on_event("startup")
def recover_image_jobs():
    IMAGE_JOBS.wake()

@app.on_event("shutdown")
def stop_image_jobs():
    IMAGE_JOBS.shutdown.set()

@app.get("/image-jobs")
def image_job_status(authorization: str | None = Header(default=None)):
    auth(authorization)
    try: return {"job": IMAGE_JOBS.status()}
    except Exception: raise HTTPException(503,"Постоянното хранилище за задачата е недостъпно")

@app.post("/image-jobs")
def image_job_start(req: ImageRunRequest, authorization: str | None = Header(default=None)):
    auth(authorization)
    try: return {"job": IMAGE_JOBS.start(req.mode, req.limit, req.collection_id, req.vendor)}
    except Conflict as exc: raise HTTPException(409,str(exc))
    except ValueError as exc: raise HTTPException(400,str(exc))
    except Exception: raise HTTPException(503,"Не може да се запише задачата. Проверете хранилището.")

@app.get("/image-jobs/vendors")
def image_job_vendors(authorization: str | None = Header(default=None)):
    auth(authorization)
    try: return {"vendors": IMAGE_JOBS.vendors()}
    except Exception: raise HTTPException(503,"Брандовете не могат да се заредят от Shopify. Опитайте отново.")

@app.post("/image-jobs/{action}")
def image_job_control(action: str, authorization: str | None = Header(default=None)):
    auth(authorization)
    try: return {"job": IMAGE_JOBS.control(action)}
    except Conflict as exc: raise HTTPException(409,str(exc))
    except ValueError as exc: raise HTTPException(400,str(exc))
    except Exception: raise HTTPException(503,"Не може да се запази състоянието")

@app.get("/image-jobs/report")
def image_job_report(authorization: str | None = Header(default=None)):
    auth(authorization)
    return Response(IMAGE_JOBS.report(),media_type="text/csv",headers={"Content-Disposition":"attachment; filename=product-images.csv"})


class FaviVariants(BaseModel):
    ids: list[str] = Field(min_length=1, max_length=25000)


@app.post("/favi/variant-status")
def favi_variant_status(req: FaviVariants, authorization: str | None = Header(default=None)):
    auth(authorization)
    import re
    from favi_status import get_status
    if any(not re.fullmatch(r'[0-9]{1,20}', v) for v in req.ids):
        raise HTTPException(400, 'Invalid variant ID')
    try:
        return get_status(config_from_env(), req.ids)
    except Exception:
        raise HTTPException(503, 'Shopify status unavailable')


from emag_preview import install_preview
install_preview(app,auth,config_from_env)

from emag_live import install_live
install_live(app,auth,config_from_env)

from seo_sales import install_sales
install_sales(app,auth,config_from_env)
