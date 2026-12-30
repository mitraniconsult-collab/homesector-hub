"use client";
import {useEffect,useState} from "react";
import {week,type Scan} from "@/lib/socialWeek";
import type {Entry} from "@/lib/socialLibrary";
import "./week.css";
type Clip={url:string;videos:string[]};
type Item=typeof week[number];
export default function Week(){
  const [results,setResults]=useState<Scan[]>([]);
  const [clips,setClips]=useState<Clip[]>([]);
  const [db,setDb]=useState<{version:string;entries:Entry[]}>();
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(true);
  const [edit,setEdit]=useState<Entry>();
  async function refresh(){
    setBusy(true);setMessage("");
    try{
      const [a,b]=await Promise.all([fetch("/api/social/week"),fetch("/api/social/library",{cache:"no-store"})]);
      if(!a.ok||!b.ok)throw Error();
      const data=await a.json();
      setResults(data.results);setClips(data.clips);setDb(await b.json());
    }catch{setMessage("Проверката е непълна. Обновете страницата.");setDb(undefined);}
    finally{setBusy(false);}
  }
  useEffect(()=>{void refresh()},[]);
  async function save(approve:boolean){
    if(!edit||!db)return;
    setBusy(true);setMessage("");
    try{
      const r=await fetch("/api/social/library",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({operation:approve?"schedule":"draft",entry:{...edit,approved:approve},version:db.version,edit:db.entries.some(e=>e.url===edit.url)})});
      const data=await r.json();
      if(!r.ok){setMessage(data.error||"Неуспешен запис.");return;}
      setDb(data);setEdit(undefined);setMessage(approve?"Добавено в опашката за Metricool.":"Запазено за преглед.");
    }catch{setMessage("Проверете връзката и опитайте отново.");}finally{setBusy(false);}
  }
  const lookup=(p:Item)=>results.find(s=>s.sku===p.sku);
  const library=(p:Item)=>db?.entries.find(e=>e.url===p.url);
  const videoCount=new Set([...clips,...results].flatMap(c=>c.videos)).size;
  return <section className="hsWeek">
    <a href="/social">← Обратно към галерията</a>
    <header><div><small>HOMESECTOR · БЪЛГАРИЯ</small><h1>31 декември – 6 януари</h1>
    <p>7 предложения за Facebook и Instagram · София · 2026 / 2027</p></div>
    <button disabled={busy||!!edit} onClick={refresh}>{busy?"Проверка…":"Обнови проверката"}</button></header>
    <div className="summary">{week.slice(0,7).filter(p=>library(p)?.approved).length} / 7 одобрени · {results.filter(r=>r.match).length} от 10 кода на марките · {results.reduce((a,r)=>a+r.photos.length,0)} снимки от марките · {videoCount} видео връзки</div>
    <p>Бройките са от Shopify на 30.12.2026 г. При отваряне проверяваме дали продуктът може да се поръча онлайн. След одобрение текстът и снимката се подават за автоматично насрочване в Metricool само за бъдещите часове. Проверка на всеки час. Вече насрочени публикации се управляват в Metricool.</p>
    {message && <p role="status">{message}</p>}
    <p><a href="/social/metricool">Опашка за Metricool →</a> · <a href="/social/videos">Видеа от официалните профили →</a></p><div className="agenda">{week.map((p,i)=>{
      const scan=lookup(p),stored=library(p),editing=edit?.url===p.url;
      const photos=[...new Set([...(scan?.photos||[]),p.photo])];
      const media=(editing?edit?.media:stored?.media)||photos[0];
      const status=scan?.available===true?"Поръчва се онлайн":scan?.available===false?"Изчерпан":"Онлайн статус неизвестен";
      return <article key={p.sku}>
        <div className="when"><strong>{p.day||"Резерва"}</strong>{p.day&&<><span>FB · {i===6?"12":"10"}:00</span><span>IG · 21:00</span></>}
        <small>{stored?.slots?.length?"Към Metricool":stored?.approved?"Само вътрешно":p.day?"За преглед":"Без дата"}</small></div>
        <div><a href={media} target="_blank" rel="noreferrer"><img loading="lazy" referrerPolicy="no-referrer" className="hero" src={media} alt={p.title}/></a>
        <small>{media===p.photo?"Shopify":"Сайт на марката"} · {photos.length} {photos.length===1?"вариант":"варианта"}</small>
        {editing&&<div className="thumbs">{photos.map(src=><button key={src} disabled={busy} aria-pressed={src===media} onClick={()=>setEdit({...edit!,media:src,rights:false})}><img src={src} alt={src===p.photo?"Shopify":p.brand} referrerPolicy="no-referrer"/></button>)}</div>}</div>
        <div><small>{p.brand} · SKU {p.sku} · {p.qty} бр. към 30.12</small><h2>{p.title}</h2>
          <div className="links"><a href={p.product} target="_blank" rel="noreferrer">Homesector ↗</a><a href={scan?.source||p.url} target="_blank" rel="noreferrer">Оригинал ↗</a>
          {scan?.videos.map((v,j)=><a key={v} href={v} target="_blank" rel="noreferrer">Видео {j+1} ↗</a>)}</div>
          <small>{busy?"Проверка…":status} · {scan?.match?"SKU съвпада":"Без автоматично потвърждение"}</small>
          {editing&&edit?<><textarea aria-label="Текст" maxLength={3000} rows={6} disabled={busy} value={edit.draft} onChange={e=>setEdit({...edit,draft:e.target.value})}/>
          <label><input type="checkbox" disabled={busy} checked={edit.rights} onChange={e=>setEdit({...edit,rights:e.target.checked})}/> Потвърдени права за снимката</label>
          <div className="links"><button disabled={busy} onClick={()=>save(false)}>Запази чернова</button>
          <button disabled={busy||!edit.rights||!edit.draft.trim()||scan?.available!==true||(!scan?.match&&edit.media!==p.photo)} onClick={()=>save(true)}>Одобри за Facebook и Instagram</button>
          <button disabled={busy} onClick={()=>setEdit(undefined)}>Отказ</button></div>{message&&<p>{message}</p>}</>:<>
          <p>{stored?.draft||p.copy}</p>
          {stored?.slots?.map(s=><p key={s.network}>{s.network} · {s.state==="scheduled" && s.receipt?<a href={s.receipt} target="_blank" rel="noreferrer">Насрочено ↗</a>:s.state==="claimed"?"Проверете Metricool":Date.parse(s.at)<=Date.now()?"Пропуснат час":"Чака насрочване"}</p>)}
          {p.day&&!stored?.slots?.some(s=>s.state!=="waiting")&&<button disabled={!db||busy||!!edit} onClick={()=>{setMessage("");setEdit(stored||{url:p.url,brand:p.brand,title:p.day+" · "+p.title,draft:p.copy,rights:false,approved:false,media});}}>Преглед и редакция</button>}</>}
        </div></article>})}</div>
    <h2>Видео от брандовете</h2><p>Общите клипове остават за ръчен преглед. Не са свързани с конкретен артикул.</p>
    {clips.map(c=><p key={c.url}><a href={c.url} target="_blank" rel="noreferrer">{new URL(c.url).hostname} ↗</a> · {c.videos.length} {c.videos.length===1?"клип":"клипа"} {c.videos.map((v,i)=><a key={v} href={v} target="_blank" rel="noreferrer"> Видео {i+1} ↗ </a>)}</p>)}
  </section>;
}
