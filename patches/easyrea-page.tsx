"use client";
import { useEffect, useState } from "react";
import ProductImages from "@/components/ProductImages";
import { easyreaTasks } from "@/lib/modules";

type RunMode = "dry" | "real";
type Job = { id:string; task:string; status:string; created_at?:string; started_at?:string|null; finished_at?:string|null; return_code?:number|null; log?:string; reports?:{filename:string;downloadUrl:string}[]; report_error?:string|null };
const cartonReportTask = "export_carton_quantities.py";
const terminal = (s?:string) => s === "success" || s === "failed";

export default function EasyreaPage(){
  const [submitting,setSubmitting]=useState(false);
  const [imagesOpen,setImagesOpen]=useState(false);
  useEffect(()=>{ if(window.location.hash==="#add-images") setImagesOpen(true); },[]);
  const [mode,setMode]=useState<RunMode>("dry");
  const [batchSize,setBatchSize]=useState("50");
  const [aiProvider,setAiProvider]=useState("auto");
  const [aiPreview,setAiPreview]=useState(false);
  const [refreshCatalog,setRefreshCatalog]=useState(false);
  const [confirmCost,setConfirmCost]=useState(false);
  const [message,setMessage]=useState("");
  const [job,setJob]=useState<Job|null>(null);
  const [selectedTask,setSelectedTask]=useState<string|null>(null);
  const [pollError,setPollError]=useState("");

  useEffect(()=>{
    let active=true;
    fetch("/api/worker/jobs",{cache:"no-store"}).then(async r=>{
      if(!r.ok) return;
      const data=await r.json();
      const jobs=Array.isArray(data.jobs)?data.jobs as Job[]:[];
      const latest=jobs.filter(j=>easyreaTasks.some(t=>t.key===j.task))
        .sort((a,b)=>String(b.created_at||b.started_at||"").localeCompare(String(a.created_at||a.started_at||"")))[0];
      if(active&&latest){setJob(latest);setSelectedTask(latest.task);}
    }).catch(()=>{});
    return()=>{active=false};
  },[]);

  async function readJob(id:string){
    const r=await fetch(`/api/worker/jobs/${id}`,{cache:"no-store"});
    const d=await r.json();
    if(!r.ok) throw new Error(d.error||d.detail||"Неуспешно четене на job статуса");
    setJob(d.job); setPollError(""); return d.job as Job;
  }

  useEffect(()=>{
    if(!job?.id || terminal(job.status)) return;
    let stopped=false; let timer:number;
    const tick=async()=>{
      try{ const latest=await readJob(job.id); if(!stopped && !terminal(latest.status)) timer=window.setTimeout(tick,2000); }
      catch(e){ if(!stopped){ setPollError(e instanceof Error?e.message:"Грешка при live обновяването"); timer=window.setTimeout(tick,4000); } }
    };
    timer=window.setTimeout(tick,700);
    return()=>{stopped=true; window.clearTimeout(timer)};
  },[job?.id,job?.status]);


  async function run(task:string, confirmed=false){
    if(submitting || (job && !terminal(job.status))) return;
    if(task==="sync_cost.py" && mode==="real" && !confirmed){setConfirmCost(true);return;}
    setConfirmCost(false);
    setSubmitting(true);
    setSelectedTask(task);
    setMessage("Подготвям задачата…"); setPollError(""); setJob(null);
    try{
      if(task === "sync.py" || task === "import_products.py" || task === "export_order_skus.py" || task === "sync_cost.py" || task === cartonReportTask){
        const health=await fetch("/api/worker/health",{cache:"no-store"});
        const configuration=await health.json().catch(()=>({}));
        if(task===cartonReportTask && (!health.ok || configuration.carton_report_version !== 1)) throw new Error("Worker не е готов за отчета с бройки в кашон.");
        if(task==="sync_cost.py" && (!health.ok || configuration.cost_sync_version !== 1)) throw new Error("Worker още не е обновен за опресняване на себестойността.");
        if(task==="export_order_skus.py" && (!health.ok || configuration.order_skus_version !== 1)) throw new Error("Worker още се обновява за отчета по поръчки. Изчакайте и опитайте отново.");
        if(task==="import_products.py" && (!health.ok || configuration.import_version !== 5)) throw new Error("Worker още се обновява за запазения каталог. Изчакайте и опитайте отново.");
        if(task==="sync.py" && (!health.ok || configuration.stock_sync_version !== 2)) throw new Error("Python Worker още използва старата синхронизация. Обновете Worker до последната версия, преди да стартирате общата задача.");
      }
      const r=await fetch("/api/worker/jobs/run",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({task,mode:task==="export_order_skus.py"||task===cartonReportTask?"dry":mode,batch_size:Number(batchSize),batch_number:1,ai_provider:aiProvider,ai_preview:mode==="dry"&&aiPreview,refresh_catalog:task==="import_products.py"&&refreshCatalog})});
      const d=await r.json(); if(!r.ok) throw new Error(d.error||d.detail||"Worker error");
      setJob(d.job); setMessage(task===cartonReportTask?"Отчетът е стартиран.":mode==="dry" ? "Тестът е стартиран." : "Задачата е стартирана.");
    }catch(e){setMessage(e instanceof Error?e.message:"Задачата не може да се стартира в момента.")}finally{setSubmitting(false)}
  }


  return <>
    <div className="pageHead"><div><h1>Easyrea Sync</h1><p>Синхронизация на каталога и обработка на поръчки.</p></div><div className="actions">
      <button className={`btn ${mode==="dry"?"primary":"secondary"}`} aria-pressed={mode==="dry"} onClick={()=>{setConfirmCost(false);setMode("dry");}}>Тестов режим</button>
      <button className={`btn ${mode==="real"?"danger":"secondary"}`} aria-pressed={mode==="real"} onClick={()=>setMode("real")}>Реален режим</button>
    </div></div>
    <details className="hs-import-settings"><summary>Настройки за импорт</summary><div className="actions">
      <label className="field">Максимум нови продукти<input value={batchSize} onChange={e=>setBatchSize(e.target.value)}/></label>
      <label className="field">AI доставчик<select value={aiProvider} onChange={e=>setAiProvider(e.target.value)}><option value="auto">Настройката на Worker</option><option value="claude">Claude</option><option value="openai">OpenAI</option></select></label>
      {mode==="dry"&&<label className="field"><span><input type="checkbox" style={{width:16,height:16}} checked={aiPreview} onChange={e=>setAiPreview(e.target.checked)}/> AI пример за до 5 нови продукта</span></label>}
      <label className="field"><span><input type="checkbox" style={{width:16,height:16}} checked={refreshCatalog} onChange={e=>setRefreshCatalog(e.target.checked)}/> Обнови каталога от Easyrea</span></label>
    </div>
    <div className="notice">Импорт: каталогът и вече прочетените продуктови карти се пазят 24 часа. При нужда използвайте „Обнови каталога от Easyrea“. Тестът по подразбиране прави отчет без AI заявки. REAL RUN проверява SKU и EAN в Shopify преди всеки запис и запазва готовите продукти като Draft.</div></details>
    <h2>Задачи</h2>
    <div className="card hs-easyrea-tasks"><table className="table"><thead><tr><th>Задача</th><th></th></tr></thead><tbody>
      {easyreaTasks.map(t=><tr key={t.key}><td><strong>{t.name}</strong>{t.key===cartonReportTask&&<div className="muted">CSV по SKU от актуалния каталог на Easyrea. Данни без потвърдена стойност се отбелязват за проверка. Без промени в Shopify.</div>}{t.key==="sync_cost.py"&&<div className="muted">Обновява себестойността на артикулите.</div>}{t.key==="import_products.py"&&<div className="muted">Проверка по SKU и EAN · всички снимки · Claude / OpenAI · Product category · Draft</div>}{t.key==="export_order_skus.py"&&<div className="muted">Excel + CSV · общо по SKU · филтър по бранд · редове по поръчки · липсващи SKU за проверка. Само четене, включва частични изпращания. Не приспада наличности / вече заявена стока.</div>}{t.key==="export_missing_skus.py"&&<div className="muted">EAN на варианти без SKU: atmosphera, Hesperide, Secret De Gourmet, 5five, Neka.</div>}</td><td><button className="btn secondary" disabled={submitting || (!!job&&!terminal(job.status))} onClick={()=>run(t.key)}>Пусни</button>{t.key==="sync_cost.py"&&confirmCost&&mode==="real"&&<div className="notice"><p>Да обновя себестойността в Shopify?</p><button type="button" className="btn danger" disabled={submitting} onClick={()=>run(t.key,true)}>Потвърди и пусни</button> <button type="button" className="btn secondary" onClick={()=>setConfirmCost(false)}>Отказ</button></div>}{selectedTask===t.key&&<div style={{minWidth:240,marginTop:10}} aria-live="polite">{message&&<p role="status">{message}</p>}{job?.task===t.key&&<><p><strong>{job.status==="success"?"Завършена успешно":job.status==="failed"?"Неуспешна":job.status==="queued"?"Изчаква":"Изпълнява се"}</strong></p><p className="muted">ID: {job.id}</p>{job.log&&<details open={!terminal(job.status)}><summary>Прогрес и журнал</summary><pre style={{maxHeight:250,overflow:"auto",whiteSpace:"pre-wrap",overflowWrap:"anywhere",fontSize:12}}>{job.log.slice(-12000)}</pre></details>}{!job.log&&!terminal(job.status)&&<p className="muted">Изчакване на първите записи от Worker…</p>}</>}{pollError&&<p role="alert">Временно няма връзка със статуса. Опитваме отново.</p>}</div>}</td></tr>)}
      <tr><td><strong>Добави снимки</strong><div className="muted">Оригинали от Decoration Brands · избор на бранд · SKU/EAN · Active, Draft и Archived · подробен CSV отчет</div></td><td><button className="btn secondary" onClick={()=>setImagesOpen(v=>!v)}>{imagesOpen?"Скрий":"Отвори"}</button></td></tr>
    </tbody></table></div>
    <section id="add-images" style={{scrollMarginTop:24}}>{imagesOpen&&<ProductImages/>}</section>
    {job?.reports?.map(r=><div className="sectionTitle" key={r.downloadUrl}><a className="btn primary" href={r.downloadUrl}>Свали {r.filename}</a><a className="btn secondary" href="/reports">Всички отчети</a></div>)}
    {job?.report_error&&<div className="notice">Отчетът временно е недостъпен.</div>}
  </>;
}
