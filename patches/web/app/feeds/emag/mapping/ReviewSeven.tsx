"use client";
import {useState} from "react";
type Preview={id:string;ean:string;sku:string;title:string;option?:string;category:string;gross:number;fields:{name:string;value:string}[]};
export default function ReviewSeven(){
 const [id,start]=useState(""),[lines,edit]=useState(""),[confirmed,confirmAll]=useState(false);
 const [receipt,token]=useState(""),[rows,show]=useState<Preview[]>([]),[note,message]=useState(""),[busy,lock]=useState(false);
 function reset(){token("");show([])}
 async function request(action:"begin"|"check"|"queue"){
  if(action==="queue"&&!window.confirm("Потвърждавам само седемте проверени реда от №865263 с 3 бр. и 10 дни. Да подготвя XML №1752?"))return;
  lock(true);message("");
  try{
   const res=await fetch("/api/feeds/emag/review-seven",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action,id,lines,confirmed,receipt,approve:action==="queue"?"865263-7-3-10":undefined})});
   const data=await res.json();
   if(!res.ok)throw Error(data.error||"Проверете отново.");
   if(action==="begin"){
    reset();start(data.id);edit("");confirmAll(false);
    message("Проверете 21 ключа до "+new Date(data.expires).toLocaleString("bg-BG",{timeZone:"Europe/Sofia"})+" ч. София.");
   }else if(action==="check"){
    show(data.preview);token(data.receipt);message("Успешна проба за 7 реда. Проверете цените и характеристиките.");
   }else if(data.queued===7){reset();start("");window.location.reload()}
  }catch(e){reset();message(e instanceof Error?e.message:"Опреснете страницата.")}finally{lock(false)}
 }
 return <details><summary>Проверка на 7 отказани реда от №865263</summary>
 <p>Само непосредствено след частичното архивиране. Изчакайте нова сверка с eMAG и започнете ръчната проверка. Проверката и XML са валидни общо до 30 минути от старта.</p>
 <button type="button" className="btn" disabled={busy} onClick={()=>void request("begin")}>Започни нова проверка</button>
 {id&&<>
 <p>Потърсете всеки продукт в eMAG по три отделни ключа във всички статуси. Въведете по един ред за всеки проверен продукт.</p>
 <textarea disabled={busy} aria-label="Седем реда с EAN SKU ID" placeholder="EAN SKU ID" value={lines} rows={7} onChange={e=>{edit(e.target.value);reset();confirmAll(false)}}/>
 <label><input type="checkbox" disabled={busy} checked={confirmed} onChange={e=>{confirmAll(e.target.checked);reset()}}/>След началото на тази проверка сверих всички 7 EAN, 7 SKU и 7 ID в eMAG. Няма съвпадения в никой статус, включително чернови. Категориите са свързани, количествата и срокът са потвърдени.</label>
 <button type="button" className="btn" disabled={busy||!confirmed} onClick={()=>void request("check")}>Проба без подаване</button>
 {rows.map(x=><p key={x.id}>{x.id} · {x.ean} · {x.sku} · {x.title} {x.option} · категория {x.category} · {(x.gross/100).toFixed(2)} € с ДДС · {x.fields.map(f=>f.name+" "+f.value).join(", ")}</p>)}
 {receipt&&rows.length===7&&<button type="button" className="btn" disabled={busy||!confirmed} onClick={()=>void request("queue")}>Подготви XML за 7 продукта · 3 бр. за 10 дни</button>}
 </>}
 <p role="status">{note}</p></details>
}
