"use client";
import {useEffect,useState} from "react";
import type {Decision} from "@/lib/emag/LiveRules";
import type {Audit} from "@/lib/emag/LiveService";
const path="/api/feeds/emag/live";
const fmt=(x:number|null)=>x&&x>0?(x/100).toFixed(2):"—";
const when=(t:number)=>new Date(t).toLocaleString("bg-BG",{timeZone:"Europe/Sofia"});
export default function Control(){
 const [info,setInfo]=useState<{audit?:Audit;enabled:number;last?:{time:number;count:number;skipped:number;held?:Decision[];expired?:boolean;scopeTime?:number;rows:Decision[]}}>({enabled:0});
 const [err,error]=useState(""),[busy,set]=useState(false),[filter,f]=useState(""),[q,search]=useState(""),[show,last]=useState(false);
 const [manual,paste]=useState(""),[file,choose]=useState<File|null>(null);
 async function reload(){const r=await fetch(path,{cache:"no-store"});if(!r.ok)throw Error("Проблем при зареждане");setInfo(await r.json())}
 useEffect(()=>{void reload().catch(e=>error(e.message))},[]);
 const a=info.audit,rows=(show?info.last?.rows:a?.rows)||[],counts=new Map<string,number>();
 for(const r of rows)counts.set(r.reason,(counts.get(r.reason)||0)+1);
 const selected=rows.filter(r=>(!filter||r.reason===filter)&&[r.id,r.pnk,r.title,r.ean].join(" ").toLowerCase().includes(q.toLowerCase()));
 const zero=rows.filter(r=>r.target===0).length,active=rows.filter(r=>Number(r.target)>0).length;
 async function send(action:string,kind=""){
  set(true);error("");
  try{
   const data=new FormData();data.set("action",action);data.set("kind",kind);data.set("time",String(a?.time));
   if(action==="audit"){if(file)data.set("file",file);else if(manual.trim())data.set("manual",manual.trim())}
   const r=await fetch(path,{method:"POST",body:data}),x=await r.json();if(!r.ok)throw Error(x.error);
   await reload();last(false);f("");search("")
  }catch(e){error(e instanceof Error?e.message:"Неуспешна заявка")}finally{set(false)}
 }
 return <div className="card stack" style={{marginTop:18}}>
 <h2>eMAG BG · контрол на цени и наличности</h2>
 <p>В основния списък има {info.enabled} оферти. Графикът се управлява в eMAG. След 7 дни се запазва синхронизацията на количества при непроменена цена. За промяна на цена или възстановяване на нулирана оферта е нужна нова сверка. Фийд №1751 обновява само съществуващи оферти. Onyx №3483 е потвърден отделно и е добавен към първоначалната група до следващата сверка.</p>
 {info.last&&<p>Последно подаден XML · {when(info.last.time)} · {info.last.count} реда · {info.last.skipped} пропуснати. <a href="https://marketplace.emag.bg/feed/history/1751" target="_blank" rel="noopener noreferrer">Проверете приемането в eMAG</a>. Проверката на XML също се отчита като подаване.</p>}
 {info.last?.scopeTime&&<p>Последно подаване по списък от {when(info.last.scopeTime)} · {info.last.expired?"ограничен режим":"стандартен режим"}</p>}
 {info.last?.held?.length ? <details><summary>Пропуснати оферти при последното подаване ({info.last.held.length})</summary>
 <div style={{overflow:"auto",maxHeight:320}}><table><thead><tr>{["№","EAN","Продукт","Причина","BG бр.","Shopify €","Нетна цел","Мин.","Макс."].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{info.last.held.map(r=><tr key={r.id}>{[r.id,r.ean,r.title,r.reason,r.qty,fmt(r.gross),fmt(r.net),fmt(r.min),fmt(r.max)].map((x,i)=><td key={i}>{x??"—"}</td>)}</tr>)}</tbody></table></div></details>:null}
 <label>Експорт от eMAG до 4 часа · XLSX с цени, лимити и наличности <input type="file" accept=".xlsx" onChange={e=>choose(e.target.files?.[0]||null)}/></label>
 <details><summary>Ръчна сверка на проверени оферти</summary><p>JSON масив от редове [ID, EAN, PNK, бройки, нетна цена, минимум, максимум, основна цена, комисиона %, позиция]. Въведете само активни оферти 3P с 20% ДДС в EUR. Файлът има предимство.</p><textarea aria-label="Проверени оферти" style={{width:"100%"}} value={manual} onChange={e=>paste(e.target.value)}/></details>
 <div><button className="btn primary" disabled={busy} onClick={()=>send("audit")}>{busy?"Проверявам…":file||manual?"Свери с Shopify":"Прочети Shopify без импорт"}</button> <button className="btn" disabled={busy} onClick={()=>reload().catch(e=>error(e.message))}>Обнови резултата</button></div>
 {err&&<p role="alert">{err}</p>}
 {a&&<><p>{when(a.time)} · {a.count} общо · {a.active} активни · {a.rows.length} с уникален валиден EAN и PNK</p>
 {info.last&&<label><input type="checkbox" checked={show} onChange={e=>{last(e.target.checked);f("")}}/> Последно подадени редове</label>}
 <strong>{zero} за нулиране · {active} с наличност · {rows.length-zero-active} извън фийда</strong>
 <p>{Array.from(counts).map(([k,n])=>k+" ("+n+")").join(" · ")}</p>
 <p>Нетни суми в EUR. При нулиране се запазва проверената цена от eMAG. За наличните се проверява крайната цена с ДДС. Минимумите са закръглени нагоре до цент, максимумите надолу. При липсваща комисиона използваме 25% само за проверка на маржа. При липса на лимити се допуска само нулиране със същата нетна цена.</p>
 <div><select aria-label="Група" value={filter} onChange={e=>f(e.target.value)}><option value="">Всички</option>{Array.from(counts.keys()).map(k=><option key={k}>{k}</option>)}</select> <input placeholder="ID, EAN, PNK или име" value={q} onChange={e=>search(e.target.value)}/></div>
 <div style={{overflow:"auto",maxHeight:420}}><table style={{minWidth:1190}}><thead><tr>{["ID","EAN","PNK","Продукт","Решение","eMAG бр.","BG бр.","Цел бр.","eMAG","Shopify с ДДС","Нетна цел","Мин.","Макс.","Основна","Купи","Ком. %"].map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>{selected.map(r=><tr key={r.id}>{[r.id,r.ean,r.pnk,r.title,r.reason,r.stock,r.qty,r.target,r.exact??fmt(r.sale),fmt(r.gross),r.exact??fmt(r.price??r.net),fmt(r.min),fmt(r.max),fmt(r.best),r.buy,r.fee].map((x,i)=><td key={i}>{x??"—"}</td>)}</tr>)}</tbody></table></div>
 {!show&&<div>{zero>0&&<button className="btn" disabled={busy} onClick={()=>send("enable","zero")}>Разреши само нулиране ({zero})</button>} {active>0&&<button className="btn" disabled={busy} onClick={()=>send("enable","all")}>Разреши всички проверени ({zero+active})</button>} {info.enabled>0&&<button className="btn" disabled={busy} onClick={()=>send("stop")}>Спри подаването от Hub</button>}</div>}
 </>}
 </div>
}