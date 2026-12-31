"use client";
import {brandMovies,jjaClips} from "@/lib/brandMovies";
import {useEffect,useState} from "react";
import {defaultBrands} from "@/lib/socialDefaults";
import {validEntry,recordKey,type Entry} from "@/lib/socialLibrary";

type Seed = {brandName:string; canonicalUrl:string; title:string; imageUrl?:string|null; draft?:string};
type Data = {entries:Entry[]; version:string};
const endpoint="/api/social/library";
const blank:Entry={brand:defaultBrands[0].name,title:"",url:"",media:"",draft:"",approved:false,rights:false};

export default function Library({seed,clear}:{seed?:Seed;clear:()=>void}) {
  const [data,setData]=useState<Data>();
  const [entry,setEntry]=useState<Entry>();
  const [edit,setEdit]=useState(false);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [filter,setFilter]=useState("all");
  async function sync(save?:Entry,operation?:string) {
    setBusy(true);
    setMessage("");
    try {
      const response=await fetch(endpoint,save ? {method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({operation,entry:save,version:data?.version,edit:operation==="tv"||edit})} : {cache:"no-store"});
      const result=await response.json();
      if (!response.ok) { setMessage(result.error || "Неуспешна заявка."); return; }
      setData(result);
      if (save) { setEntry(undefined);setFilter("all");setMessage("Запазено в библиотеката."); }
    } catch { setMessage("Връзката се прекъсна. Проверете библиотеката преди нов опит."); }
    finally { setBusy(false); }
  }
  useEffect(()=>{void sync();},[]);
  function open(item:Entry, editing=false) {setEntry(item);setEdit(editing);setMessage("");}
  function patch(changes:Partial<Entry>) {if(entry)setEntry({...entry,...changes,approved:false});}
  return <section id="library" className="card">
  <details><summary>Интериорни и продуктови видеа от JJA · {jjaClips.length}</summary>
  <p>Връзки към марките, Instagram и TikTok, независимо от наличността. За телевизора свържете разрешен MP4 или WebM и проверете варианта преди включване.</p>
  {jjaClips.map(m=><p key={m.source}><a target="_blank" rel="noreferrer" href={m.source}>{m.source.includes('tiktok.com')?'TikTok · ':m.source.includes('instagram.com')?'Instagram · ':''}{m.title} ↗</a> · <a target="_blank" rel="noreferrer" href={m.url}>{m.brand}</a> {m.sku}
  <button className="btn secondary" disabled={!data||busy||!!entry} onClick={()=>{
   const seed={...blank,brand:m.brand,title:m.title,url:m.source,tvVariant:m.variant,tvMood:true};
   const old=data?.entries.find(a=>recordKey(a)===recordKey(seed));
   if(old?.slots?.length){setMessage("Използвайте бутона ТВ до записа в библиотеката.");return}
   open(old||seed,!!old)
  }}>Подготви за ТВ</button></p>)}</details>
  <details><summary>Продуктови видеа · Homesector TV и социални мрежи</summary>
  <p>Провери правата и избери къде да се използва всеки запис. Запазването като чернова не насрочва публикация.</p>
  {brandMovies.map(m=><p key={m.sku}><a href={m.media} target="_blank" rel="noreferrer">{m.title} · {m.sku}</a>{" "}
   <button className="btn secondary" disabled={!data||busy||!!entry} onClick={()=>{
    const seed={...blank,brand:m.brand,title:m.title,url:m.url,media:m.media,tvVariant:m.variant};
    const old=data?.entries.find(a=>recordKey(a)===recordKey(seed));
    if(old?.slots?.length){setMessage("Използвайте бутона ТВ до записа в библиотеката.");return}open(old||seed,!!old)
   }}>Избери видео</button></p>)}</details>
    <h2>Обща библиотека · {data?.entries.length ?? "…"}</h2>
    <p>Тук се пазят текстове и връзки към оригиналите. Одобрението е вътрешно и не публикува нищо.</p>
    <div className="actions">
      <button className="btn primary" disabled={!data || busy || !!entry} onClick={()=>open(blank)}>Добави по линк</button>
      <button className="btn secondary" disabled={busy || !!entry} onClick={()=>sync()}>Обнови</button>
      <select aria-label="Статус" value={filter} onChange={e=>setFilter(e.target.value)}>
        <option value="all">Всички</option><option value="draft">За преглед</option><option value="approved">Одобрени</option>
      </select>
    </div>
    {message && <p className="notice" role="status">{message}</p>}
    {seed && <div className="notice">Избран материал · {seed.title}{" "}
      <button className="btn secondary" disabled={!!entry || !data || busy} onClick={()=>{
        open({...blank,brand:seed.brandName,url:seed.canonicalUrl,title:seed.title,media:seed.imageUrl||"",draft:seed.draft||""});clear();
      }}>Зареди за преглед</button> <button className="btn secondary" onClick={clear}>Откажи избора</button></div>}
    {entry && <fieldset disabled={busy} style={{border:0,padding:0,minWidth:0}}>
      <label className="field">Марка<select disabled={edit} value={entry.brand} onChange={e=>patch({brand:e.target.value})}>
        {defaultBrands.map(b=><option key={b.id}>{b.name}</option>)}</select></label>
      <label className="field">Оригинал (https://)<input disabled={edit} value={entry.url} onChange={e=>patch({url:e.target.value.trim()})}/></label>
      <label className="field">Заглавие<input maxLength={500} value={entry.title} onChange={e=>patch({title:e.target.value})}/></label>
      <label className="field">Снимка или видео (по избор, без пароли и временни ключове)<input value={entry.media} onChange={e=>patch({media:e.target.value.trim(),tvEnabled:false})}/></label>
      <label className="field">Текст на български<textarea rows={5} maxLength={3000} value={entry.draft} onChange={e=>patch({draft:e.target.value})}/></label>
      <label><input type="checkbox" checked={entry.rights} onChange={e=>patch({rights:e.target.checked,tvEnabled:false})}/> Потвърдени права за използване на материала</label>
      <label className="field">Shopify вариант за ТВ (числов ID, по избор)<input value={entry.tvVariant||""} onChange={e=>patch({tvVariant:e.target.value.trim(),tvEnabled:false})}/></label>
      <label><input type="checkbox" checked={!!entry.tvEnabled} disabled={!entry.rights||!entry.tvVariant||!entry.media} onChange={e=>patch({tvEnabled:e.target.checked})}/> Разреши на витрината за този вариант · директен MP4 / WebM или снимка</label>
      {entry.tvEnabled && <label><input type="checkbox" checked={!!entry.tvMood} onChange={e=>patch({tvMood:e.target.checked})}/> Интериорно видео на цял екран преди продукта</label>}
      <div className="actions">
        <button className="btn secondary" disabled={!validEntry({...entry,approved:false})} onClick={()=>sync({...entry,approved:false})}>Запази като чернова</button>
        <button className="btn primary" disabled={!validEntry({...entry,approved:true})} onClick={()=>sync({...entry,approved:true})}>Одобри за планиране</button>
        <button className="btn secondary" onClick={()=>setEntry(undefined)}>Отказ</button>
      </div>
    </fieldset>}
    {data?.entries.filter(e=>filter==="all" || e.approved===(filter==="approved")).map(e=>
      <p key={recordKey(e)}><span className="badge">{e.approved?"Одобрено":"За преглед"}</span> {e.brand} · <a target="_blank" rel="noreferrer" href={e.url}>{e.title}</a>{" "}
      {e.media && <a target="_blank" rel="noreferrer" href={e.media}>Медия ↗ </a>}
      {e.media && e.rights && <button className="btn secondary" disabled={busy||!!entry} onClick={()=>{
        const tvVariant=e.tvEnabled?e.tvVariant:window.prompt("Числов Shopify ID на варианта за витрината",e.tvVariant||"")?.trim()
        if(!tvVariant)return
        void sync({...e,tvVariant,tvEnabled:!e.tvEnabled},"tv")
      }}>{e.tvEnabled?"Спри ТВ":"Включи ТВ"}</button>}
      <button disabled={busy || !!entry || !!e.slots?.length} className="btn secondary" onClick={()=>open(e,true)}>{e.slots?.length?"Управление от календара":"Преглед"}</button></p>)}
  </section>;
}

