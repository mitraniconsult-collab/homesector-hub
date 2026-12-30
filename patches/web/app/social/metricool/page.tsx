"use client";
import {useState,useEffect} from "react";
import type {Entry,Slot} from "@/lib/socialLibrary";
import {week} from "@/lib/socialWeek";
import {ready} from "@/lib/socialSlots";
type Data={entries:Entry[];version:string};
const endpoint="/api/social/library";
export default function Queue(){
  const [data,setData]=useState<Data>();
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState("");
  const [receipt,setReceipt]=useState<Record<string,string>>({});
  async function send(entry?:Entry,slot?:Slot,id=""){
    setBusy(true);setNote("");
    try{
      const response=await fetch(endpoint,entry&&slot?{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({entry,edit:true,version:data?.version,operation:slot.state==="waiting"?"claim":"confirm",network:slot.network,at:slot.at,receipt:receipt[id]})}:{cache:"no-store"});
      const result=await response.json();
      if(!response.ok){setNote(result.error||"Грешка при проверката.");setData(undefined);return;}
      setData(result);
      if(slot)setNote((slot.state==="waiting"?"Поето · ":"Записано · ")+id);
    }catch{setData(undefined);setNote("Няма потвърждение. Проверете преди нов опит.");}finally{setBusy(false);}
  }
  useEffect(()=>{void send()},[]);
  const rows=(data?.entries||[]).flatMap(entry=>(entry.slots||[]).map(slot=>({entry,slot}))).sort((a,b)=>a.slot.at.localeCompare(b.slot.at));
  return <section><a href="/social/week">← Календар</a><h1>Metricool · Homesector · 7417598</h1>
    <p>Само изрично одобрени публикации от календара. Часова зона Europe/Sofia. Служебните бутони запазват място за обработка и записват потвърждението от Metricool. Ръчното поемане спира автоматичния опит.</p>
    <button className="btn secondary" disabled={busy} onClick={()=>send()}>Обнови</button>
    <p role="status">{note}</p>
    {data&&!rows.length&&<p>Няма заявки за насрочване.</p>}
    {rows.map(({entry,slot})=>{
      const product=week.find(p=>p.url===entry.url);
      if(!product)return null;
      const id=product.sku+"-"+slot.network+"-"+slot.at.slice(0,10);
      return <article className="card" key={id}><h2>{id}</h2><p>{slot.network} · {slot.at}</p>
        <p>{entry.approved&&entry.rights?"Одобрено · потвърдени права":"Спряно"}</p>
        <pre style={{whiteSpace:"pre-wrap"}}>{entry.draft}</pre>
        <p><a href={entry.media} target="_blank" rel="noreferrer">Одобрена снимка</a> · <a href={product.product} target="_blank" rel="noreferrer">Продукт</a></p>
        {slot.state==="scheduled"?<a href={slot.receipt} target="_blank" rel="noreferrer">Насрочено в Metricool ↗</a>:slot.state==="claimed"?<>
          <p>В обработка · провери в Metricool преди всяко действие</p>
          <label>Потвърждение от Metricool<input type="url" value={receipt[id]||""} onChange={e=>setReceipt({...receipt,[id]:e.target.value})}/></label>
          <button className="btn secondary" disabled={busy||!receipt[id]} onClick={()=>send(entry,slot,id)}>Запиши потвърждението</button>
        </>:ready(entry,slot)?<button className="btn secondary" disabled={busy} onClick={()=>send(entry,slot,id)}>Поеми за насрочване</button>:<p>Часът е изтекъл или липсва разрешение</p>}
      </article>
    })}
  </section>;
}