"use client";
import {useEffect,useState} from "react";
import {checkOffers,offerXml,type Entry,type Result,type Row} from "./OfferChecks";
const names:Record<string,string>={ready:"В тестовия XML",empty:"Изчерпани",offline:"Архивирани, чернови или непубликувани",invalid:"Невалиден или липсващ EAN",missing:"Без съвпадение",ambiguous:"Повторен EAN или PNK",content:"Непълни продуктови данни",unknown:"Неизвестна наличност",price:"Проверка на цена или данък"};
const api="/api/worker/emag/shopify-preview";
async function request(url:string, options:RequestInit={}){
 const r=await fetch(url,{cache:"no-store",...options});
 if(!r.ok)throw Error("Проверката е прекъсната. HTTP "+r.status);
 return r.json();
}
export default function ShopPreview({stamp}:{stamp:string}){
 const [report,setReport]=useState<Result>({phase:"none"});
 const [error,setError]=useState(""),[query,setQuery]=useState(""),[reason,setReason]=useState("");
 const [page,setPage]=useState(0),[loading,setLoading]=useState(false),[down,setDown]=useState(false);
 const [checks,setChecks]=useState<ReturnType<typeof checkOffers>|null>(null);
 const [onlyActive,setOnlyActive]=useState(false);
 const url=api+"?uploadedAt="+encodeURIComponent(stamp);
 const run=report.run||"";
 useEffect(()=>{
  let cancel=false,timer:ReturnType<typeof setTimeout>;
  const poll=async()=>{
   try{
    const data=await request(url+(run?"&run="+run:""));
    if(cancel)return;
    setReport(data);setError("");
    if(data.phase==="running") timer=setTimeout(poll,4000);
   }catch{if(!cancel)setError("Няма връзка с проверката. Опреснете страницата.");}
  };
  void poll();return ()=>{cancel=true;clearTimeout(timer)};
 },[url,run]);
 async function validate(data:Result){
  const registry=await request("/api/feeds/emag/mapping?details=1") as {uploadedAt:string;offers:Entry[]};
  if(registry.uploadedAt!==stamp||data.uploadedAt!==stamp||data.phase!=="done"||!data.run)throw Error();
  const verified=checkOffers(data,registry.offers);
  for(const kind of ["ready","zeros"] as const){
    const rows=verified[kind];
    if(rows.length)verifyXml(offerXml(rows,kind==="zeros"),rows,kind);
  }
  return verified;
 }
 useEffect(()=>{
  let cancel=false;
  setChecks(null);
  if(report.phase==="done"){
    void validate(report).then(x=>{if(!cancel)setChecks(x)}).catch(()=>{if(!cancel)setError("Проверете регистъра, цените и наличностите преди изтегляне. Генерирайте отново.")});
  }
  return ()=>{cancel=true};
 },[report,stamp]);
 async function start(){
  setLoading(true);setError("");
  try{
   const data=await request("/api/feeds/emag/mapping?details=1");
   if(data.uploadedAt!==stamp||!data.offers)throw Error("Регистърът е променен. Опреснете страницата.");
   const offers=data.offers.map(({offerId,ean,pnk,sku}:Record<string,string>)=>({offerId,ean,pnk,sku}));
   const x=await request(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({uploadedAt:stamp,offers})});
   setPilot("");setOnlyActive(false);setPage(0);setQuery("");setReason("");setReport({phase:"running",run:x.run});
  }catch(e){setError(e instanceof Error?e.message:"Неуспешна проверка");}
  finally{setLoading(false);}
 }
 async function current(){
  const data:Result=await request(url+"&run="+run);
  if(data.run!==run||!run||data.finished!==report.finished)throw Error();
  return validate(data);
 }
 function verifyXml(body:string,rows:Row[],kind:"products"|"ready"|"zeros"){
   const doc=new DOMParser().parseFromString(body,"application/xml");
   const products=kind==="products";
   if(doc.querySelector("parsererror")||doc.documentElement.tagName!==(products?"products":"offers")||doc.documentElement.children.length!==rows.length)throw Error();
   Array.from(doc.documentElement.children).forEach((el,i)=>{
     const r=rows[i],get=(k:string)=>el.querySelector(k)?.textContent;
     if(get(products?"product_id":"vendor_ext_id")!==r.offer||get("ean")!==r.ean||
       get(products?"pnk":"part_number_key")!==r.pnk||get(products?"product_code":"part_number")!==r.code||
       get("stock")!==String(kind==="zeros"?0:r.available)||
       (kind==="zeros"?el.querySelector("sale_price")!==null:get("sale_price")!==r.net)||
       (!products&&(kind==="zeros"?el.querySelector("price_gross_eur")!==null:get("price_gross_eur")!==r.gross))||
       (products&&get("vat")!=="20"))throw Error();
   });
 }
 function download(body:string,name:string,rows:Row[],kind:"products"|"ready"|"zeros"){
   verifyXml(body,rows,kind);
   const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([body],{type:"application/xml"}));a.download="eMAG-BG-"+name+"-"+report.finished+".xml";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }
 function selectRows(verified:ReturnType<typeof checkOffers>,kind:"ready"|"zeros"){
   return verified[kind].filter(r=>(!onlyActive||verified.live.has(r.offer))&&(!pilot||r.ean===pilot));
 }
 const [pilot,setPilot]=useState("");
 const selectedReady=checks?selectRows(checks,"ready").length:0,selectedZeros=checks?selectRows(checks,"zeros").length:0;
 async function updates(kind:"ready"|"zeros"){
   setDown(true);setError("");
   try{
    const rows=selectRows(await current(),kind);
    download(offerXml(rows,kind==="zeros"),"test-"+kind+(onlyActive?"-active":"")+(pilot?"-"+pilot:""),rows,kind);
   }catch{setError("Проверката е изтекла или данните са променени. Генерирайте отново.");}finally{setDown(false);}
 }
 async function xml(){
  setDown(true);setError("");
  try{
   const all:string[]=[];const count=report.summary?.ready||0;
   for(let p=0;p*10<count;p++){
    const x=await request(url+"&run="+run+"&part="+p);
    if(!Array.isArray(x.items))throw Error();
    all.push(...x.items);
   }
   if(!count||all.length!==count)throw Error();
   const body='<?xml version="1.0" encoding="UTF-8"?>\n<products>\n'+all.join("\n")+'\n</products>';
   download(body,"preview",(await current()).ready,"products");
  }catch{setError("Непълен или изтекъл преглед. Генерирайте отново.");}finally{setDown(false);}
 }
 const q=query.trim().toLowerCase();
 const filtered=(report.rows||[]).filter(r=>(!onlyActive||!checks||checks.live.has(r.offer))&&(!reason||(reason==="diff"?r.different:r.reason===reason))&&(!q||[r.title,r.offer,r.ean,r.pnk,r.code,r.shopSku].join(" ").toLowerCase().includes(q)));
 return <section className="card stack" style={{marginTop:16}}>
  <h2>Shopify → eMAG България · тестов XML</h2>
  <p>Продуктите, описанията, снимките, цените и свободните бройки са от Shopify. EAN свързва офертите. Различен SKU не спира съвпадението. Запазваме кода и ID на съществуващата оферта.</p>
  <p className="muted">Само преглед за 30 минути. Няма качване в eMAG. Сумите са в EUR при 20% ДДС. Изчерпаните и непубликуваните са в отделен списък за нулиране. Нови продукти не се публикуват.</p>
  <div className="actions"><button className="btn primary" disabled={loading||down||report.phase==="running"} onClick={start}>Провери каталога от Shopify</button>
  {report.phase==="done"&&!!report.summary?.ready&&<button className="btn secondary" disabled={!checks||down||loading} onClick={xml}>{down?"Подготовка…":"Продуктов XML · целият тест"}</button>}</div>
  {error&&<div role="alert">{error}</div>}
  {report.phase==="running"&&<p>Проверени варианти в Shopify · {report.scanned||0}</p>}
  {report.phase==="failed"&&<p role="alert">Проверката не завърши. Не е създаден XML.</p>}
  {report.phase==="done"&&<>
   <strong>Проверени варианти {report.scanned} · активни {report.active} · категории в XML {report.categories} · различни SKU при свързаните {report.different}</strong>
   <p>Активни варианти с EAN извън регистъра за допълнителен преглед · {report.unlinked}. Данни към {new Date((report.finished||0)*1000).toLocaleString("bg-BG",{timeZone:"Europe/Sofia"})}</p>
   {checks&&<div className="notice stack">
    <strong>Цени като в Shopify · {checks.ready.length} от {checks.ready.length} проверени до евроцент · 0% надценка</strong>
    <p>Проверени XML записи · {checks.ready.length} с цена и {checks.zeros.length} само с нулева наличност. За обновяване на оферти изберете едно поле за цена след проба в eMAG. Полето price_gross_eur включва 20% ДДС, а sale_price е без ДДС.</p>
    <p>От {checks.live.size} активни според файла на eMAG · {checks.ready.filter(r=>checks.live.has(r.offer)).length} с наличност · {checks.zeros.filter(r=>checks.live.has(r.offer)).length} за нулиране · {checks.excluded.filter(r=>checks.live.has(r.offer)).length} за преглед. Статусът от файла е ориентировъчен.</p>
    <label><input type="checkbox" checked={onlyActive} disabled={down} onChange={e=>{setOnlyActive(e.target.checked);setPage(0)}}/> Само активни според файла на eMAG</label>
    <label className="field">Проба с една оферта по EAN<input placeholder="Празно за цялата група" inputMode="numeric" disabled={down} value={pilot} onChange={e=>setPilot(e.target.value.trim())}/></label>
    {pilot&&!selectedReady&&!selectedZeros&&<p>Няма проверена оферта за този точен EAN в обхвата.</p>}
    <div className="actions">
     <button className="btn secondary" disabled={down||loading||!selectedReady} onClick={()=>updates("ready")}>Тестов XML · цени и бройки ({selectedReady})</button>
     <button className="btn secondary" disabled={down||loading||!selectedZeros} onClick={()=>updates("zeros")}>Тестов XML · нулеви бройки ({selectedZeros})</button>
    </div>
    <p className="muted">Отметката за активни оферти и точният EAN ограничават двата файла за обновяване. Търсенето и категориите по-долу важат само за таблицата. Няма изпращане в eMAG.</p>
   </div>}
   <div className="actions">{Object.entries(report.summary||{}).map(([k,v])=><button key={k} className={"btn "+(reason===k?"primary":"secondary")} onClick={()=>{setReason(k);setPage(0)}}>{names[k]} · {v}</button>)}</div>
   <div className="actions"><input placeholder="EAN, SKU, ID, PNK или име" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/><button className="btn secondary" onClick={()=>{setReason("diff");setPage(0)}}>Различен SKU</button><button className="btn secondary" onClick={()=>{setQuery("");setReason("");setPage(0)}}>Всички категории</button></div>
   <div style={{overflowX:"auto"}}><table><thead><tr><th>eMAG ID / PNK</th><th>EAN</th><th>SKU eMAG / Shopify</th><th>Shopify</th><th>Бр.</th><th>С ДДС / без ДДС</th><th>Резултат</th></tr></thead>
   <tbody>{filtered.slice(page*25,page*25+25).map(r=><tr key={r.offer}><td>{r.offer} / {r.pnk}</td><td>{r.ean}</td><td>{r.code} / {r.shopSku||"—"}</td><td>{r.title||"—"}</td><td>{r.target??r.available??"—"}</td><td>{r.gross||"—"} / {r.net||"—"}</td><td>{names[r.reason]}</td></tr>)}</tbody></table></div>
   <div className="actions"><button className="btn secondary" disabled={page===0} onClick={()=>setPage(page-1)}>Назад</button>{filtered.length?1+25*page:0}–{Math.min(filtered.length,(page+1)*25)} от {filtered.length}<button className="btn secondary" disabled={(page+1)*25>=filtered.length} onClick={()=>setPage(page+1)}>Напред</button></div>
  </>}
 </section>
}
