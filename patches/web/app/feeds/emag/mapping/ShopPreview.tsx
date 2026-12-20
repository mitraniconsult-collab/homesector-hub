"use client";
import {useEffect,useState} from "react";
type Row={offer:string;pnk:string;ean:string;code:string;shopSku?:string;variant?:string;title?:string;available?:number;gross?:string;net?:string;reason:string;different?:boolean;target?:number;index?:number};
type Result={phase:string;run?:string;rows?:Row[];scanned?:number;active?:number;unlinked?:number;categories?:number;different?:number;finished?:number;summary?:Record<string,number>};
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
 async function start(){
  setLoading(true);setError("");
  try{
   const data=await request("/api/feeds/emag/mapping?details=1");
   if(data.uploadedAt!==stamp||!data.offers)throw Error("Регистърът е променен. Опреснете страницата.");
   const offers=data.offers.map(({offerId,ean,pnk,sku}:Record<string,string>)=>({offerId,ean,pnk,sku}));
   const x=await request(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({uploadedAt:stamp,offers})});
   setPage(0);setQuery("");setReason("");setReport({phase:"running",run:x.run});
  }catch(e){setError(e instanceof Error?e.message:"Неуспешна проверка");}
  finally{setLoading(false);}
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
   const doc=new DOMParser().parseFromString(body,"application/xml");
   if(doc.querySelector("parsererror")||doc.documentElement.children.length!==count)throw Error();
   const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([body],{type:"application/xml"}));a.download="eMAG-BG-preview-"+report.finished+".xml";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }catch{setError("Непълен или изтекъл преглед. Генерирайте отново.");}finally{setDown(false);}
 }
 const q=query.trim().toLowerCase();
 const filtered=(report.rows||[]).filter(r=>(!reason||(reason==="diff"?r.different:r.reason===reason))&&(!q||[r.title,r.offer,r.ean,r.pnk,r.code,r.shopSku].join(" ").toLowerCase().includes(q)));
 return <section className="card stack" style={{marginTop:16}}>
  <h2>Shopify → eMAG България · тестов XML</h2>
  <p>Продуктите, описанията, снимките, цените и свободните бройки са от Shopify. EAN свързва офертите. Различен SKU не спира съвпадението. Запазваме кода и ID на съществуващата оферта.</p>
  <p className="muted">Само преглед за 30 минути. Няма качване в eMAG. Сумите са в EUR при 20% ДДС. Изчерпаните и непубликуваните са в отделен списък за нулиране. Нови продукти не се публикуват.</p>
  <div className="actions"><button className="btn primary" disabled={loading||down||report.phase==="running"} onClick={start}>Провери каталога от Shopify</button>
  {report.phase==="done"&&!!report.summary?.ready&&<button className="btn secondary" disabled={down||loading} onClick={xml}>{down?"Подготовка…":"Изтегли тестов XML"}</button>}</div>
  {error&&<div role="alert">{error}</div>}
  {report.phase==="running"&&<p>Проверени варианти в Shopify · {report.scanned||0}</p>}
  {report.phase==="failed"&&<p role="alert">Проверката не завърши. Не е създаден XML.</p>}
  {report.phase==="done"&&<>
   <strong>Проверени варианти {report.scanned} · активни {report.active} · категории в XML {report.categories} · различни SKU при свързаните {report.different}</strong>
   <p>Активни варианти с EAN извън регистъра за допълнителен преглед · {report.unlinked}. Данни към {new Date((report.finished||0)*1000).toLocaleString("bg-BG",{timeZone:"Europe/Sofia"})}.</p>
   <div className="actions">{Object.entries(report.summary||{}).map(([k,v])=><button key={k} className={"btn "+(reason===k?"primary":"secondary")} onClick={()=>{setReason(k);setPage(0)}}>{names[k]} · {v}</button>)}</div>
   <div className="actions"><input placeholder="EAN, SKU, ID, PNK или име" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/><button className="btn secondary" onClick={()=>{setReason("diff");setPage(0)}}>Различен SKU</button><button className="btn secondary" onClick={()=>{setQuery("");setReason("");setPage(0)}}>Всички</button></div>
   <div style={{overflowX:"auto"}}><table><thead><tr><th>eMAG ID / PNK</th><th>EAN</th><th>SKU eMAG / Shopify</th><th>Shopify</th><th>Бр.</th><th>С ДДС / без ДДС</th><th>Резултат</th></tr></thead>
   <tbody>{filtered.slice(page*25,page*25+25).map(r=><tr key={r.offer}><td>{r.offer} / {r.pnk}</td><td>{r.ean}</td><td>{r.code} / {r.shopSku||"—"}</td><td>{r.title||"—"}</td><td>{r.target??r.available??"—"}</td><td>{r.gross||"—"} / {r.net||"—"}</td><td>{names[r.reason]}</td></tr>)}</tbody></table></div>
   <div className="actions"><button className="btn secondary" disabled={page===0} onClick={()=>setPage(page-1)}>Назад</button>{filtered.length?1+25*page:0}–{Math.min(filtered.length,(page+1)*25)} от {filtered.length}<button className="btn secondary" disabled={(page+1)*25>=filtered.length} onClick={()=>setPage(page+1)}>Напред</button></div>
  </>}
 </section>
}
