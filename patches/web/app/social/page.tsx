"use client";
import { useEffect, useRef, useState } from "react";
import {catalog} from "@/lib/socialCatalog";
import Library from "./Library";
import { defaultBrands } from "@/lib/socialDefaults";
import type { CollectorItem } from "@/lib/collector";

type SocialItem = CollectorItem & { photos?: string[]; sku?: string; draft?: string; publishedId?: string };

function usable(item: SocialItem) {
  if (item.draft !== undefined || item.publishedId) return true;
  return !/^(google|chatgpt|access denied|just a moment|404 not found)(?:$|[ :.!])/i.test((item.title || "").trim())
    && !/^search the world/i.test(item.text || "");
}
const initial=catalog.map(p=>({...p,id:"catalog-"+p.sku,fingerprint:"catalog-"+p.sku,
  imageUrl:p.photos[0],text:p.title+" · SKU "+p.sku,status:"new"} as SocialItem));
function combine(saved: SocialItem[]) {
  const keys=new Set(saved.map(i=>i.fingerprint));
  return [...saved.filter(usable),...initial.filter(i=>!keys.has(i.fingerprint))];
}
export default function SocialPage() {
  const [seed,setSeed] = useState<SocialItem>();
  const [items, setItems] = useState<SocialItem[]>(initial);
  const [brand,setBrand]=useState("");
  const [source,setSource]=useState("all");
  const library = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("all");
  const [limit, setLimit] = useState(24);
  const [list, setList] = useState(false);
  const [imagesOnly,setImagesOnly] = useState(true);
  const hasImage=(item:SocialItem)=>!!item.imageUrl && /^https:\/\//.test(item.imageUrl) && !/logo_site/.test(item.imageUrl);
  const term = query.trim().toLocaleLowerCase("bg-BG");
  const filtered=items.filter(i=>
    (!imagesOnly || hasImage(i)) &&
    (!term || [i.title,i.brandName,i.sku].join(" ").toLocaleLowerCase("bg-BG").includes(term)) &&
    (stage==="all" || stage===(i.publishedId?"published":i.draft?"draft":"fresh")) &&
    i.status!=="ignored" && (!brand || i.brandName===brand) &&
     (source==="all" || (source==="catalog" ? !!i.sku : !i.sku)));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  useEffect(() => {
    try { const saved = localStorage.getItem("hs-hub-social-items"); if (saved) setItems(combine(JSON.parse(saved))); } catch { /* invalid previous cache */ }
  }, []);
  function save(next: SocialItem[]) { setItems(next); localStorage.setItem("hs-hub-social-items", JSON.stringify(next)); }
  function update(id: string, fields: Partial<SocialItem>) { save(items.map(item => item.id === id ? { ...item, ...fields } : item)); }
  async function collect() {
    setBusy("collect"); setError(""); setInfo("");
    try {
      const response = await fetch("/api/social/sources", {method:"POST"});
      const data = await response.json(); if (!response.ok) throw Error(data.error || "Грешка при събиране");
      const existing = new Map(items.map(item => [item.fingerprint, item]));
      const incoming = (data.items as SocialItem[]).filter(usable).map(item => ({ ...item, ...existing.get(item.fingerprint) }));
      const seen = new Set(incoming.map(item => item.fingerprint));
      save([...incoming, ...items.filter(item => !seen.has(item.fingerprint))]);
      setInfo(`Проверени страници — ${data.checked}. Получени материали — ${incoming.length}. Без използваем резултат — ${data.empty}.`);
    } catch (e) { setError(e instanceof Error ? e.message : "Грешка"); } finally { setBusy(""); }
  }
  async function draft(item: SocialItem) {
    setBusy(item.id); setError("");
    try {
      const response = await fetch("/api/social/draft", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ brand: item.brandName, title: item.title, text: item.text, sourceUrl: item.canonicalUrl }) });
      const data = await response.json(); if (!response.ok) throw Error(data.error || "AI грешка");
      update(item.id, { draft: data.draft, status: "reviewed" });
    } catch (e) { setError(e instanceof Error ? e.message : "Грешка"); } finally { setBusy(""); }
  }
  async function publish(item: SocialItem) {
    if (!item.draft?.trim() || !window.confirm("Да публикувам ли този текст във Facebook страницата на Homesector?")) return;
    setBusy(item.id); setError(""); setInfo("");
    try {
      const response = await fetch("/api/social/publish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: item.draft, sourceUrl: item.canonicalUrl }) });
      const data = await response.json(); if (!response.ok) throw Error(data.error || "Meta грешка");
      update(item.id, { publishedId: data.id }); setInfo(`Публикувано във Facebook: ${data.id}`);
    } catch (e) { setError(e instanceof Error ? e.message : "Грешка"); } finally { setBusy(""); }
  }
  return <section className="balance socialBalance">
    <div className="pageHead"><div><h1>Медийна библиотека</h1><p>Изберете снимка и подгответе български текст за преглед.</p></div><div className="actions">
      <a className="btn secondary" href="/social/week">Календар</a>
      <a className="btn secondary" href="/social/videos">Видеа</a>
      <button className="btn primary" type="button" onClick={()=>library.current?.showModal()}>Обща библиотека</button>
      <button className="btn secondary" disabled={!!busy} onClick={collect}>{busy === "collect" ? "Проверявам…" : "Провери източниците"}</button></div></div>
    <dialog className="balanceDrawer" aria-label="Обща библиотека" ref={library}>
      <div className="balanceDrawerTop"><strong>Homesector · Библиотека</strong>
        <button type="button" className="btn secondary" onClick={()=>library.current?.close()}>Затвори ×</button>
      </div>
      <Library seed={seed} clear={()=>setSeed(undefined)} />
    </dialog>
    <details className="balanceNote"><summary>Източници и одобрение</summary><div className="notice">На този етап се проверяват публичните сайтове на марките, не техните Instagram/Facebook постове. Събраните материали са локални до добавянето им в общата библиотека. Публикуване се извършва само след ваше потвърждение.</div></details>
    {error && <p className="notice" role="alert">{error}</p>}{info && <p className="card" role="status">{info}</p>}
    <div className="grid cards" style={{ marginTop: 18 }}><div className="card"><div className="metricLabel">Брандове</div><div className="metric">{defaultBrands.length}</div></div><div className="card"><div className="metricLabel">Материали</div><div className="metric">{items.length}</div></div><div className="card"><div className="metricLabel">Чернови</div><div className="metric">{items.filter(i => i.draft && !i.publishedId).length}</div></div><div className="card"><div className="metricLabel">Публикувани</div><div className="metric">{items.filter(i => i.publishedId).length}</div></div></div>
    <div className="sectionTitle"><h2>Материали · {filtered.length}</h2></div>
    <div className="actions balanceFilters">
      <input type="search" aria-label="Търсене по име, марка или SKU" placeholder="Име, марка или SKU" value={query} onChange={e=>{setQuery(e.target.value);setLimit(24)}}/>
      <select aria-label="Статус на материала" value={stage} onChange={e=>{setStage(e.target.value);setLimit(24)}}>
        <option value="all">Всички статуси</option><option value="fresh">За преглед</option><option value="draft">Чернови</option><option value="published">Публикувани</option>
      </select>
      <select aria-label="Марка в галерията" value={brand} onChange={e=>{setBrand(e.target.value);setLimit(24)}}>
        <option value="">Всички марки</option>{defaultBrands.map(b=><option key={b.id}>{b.name}</option>)}
      </select>
      <select aria-label="Произход" value={source} onChange={e=>{setSource(e.target.value);setLimit(24)}}>
        <option value="all">Всички източници</option><option value="catalog">Shopify · подбор</option><option value="web">Сайтове на марките</option>
      </select>
      <label className="balanceCheck"><input type="checkbox" checked={imagesOnly} onChange={e=>{setImagesOnly(e.target.checked);setLimit(24)}}/> Със снимка</label>
      <button type="button" className="btn secondary" aria-pressed={!list} onClick={()=>setList(false)}>Галерия</button>
      <button type="button" className="btn secondary" aria-pressed={list} onClick={()=>setList(true)}>Списък</button>
      <button type="button" className="btn secondary" onClick={()=>{setBrand("");setSource("all");setStage("all");setImagesOnly(false);setQuery("");setLimit(24)}}>Изчисти</button>
    </div>
    <p className="muted">Подборът от Shopify е от 30.12.2026 г. Проверете наличността преди публикуване.</p>
    <details><summary>Официални сайтове</summary>{defaultBrands.map(b=><p key={b.id}><a href={b.website} target="_blank" rel="noreferrer">{b.name}</a> · {b.enabled?"Проверка на сайта":"Ръчно добавяне"}</p>)}</details>
    <div className={list?"balanceGrid compact":"balanceGrid"}>{filtered.length === 0 ? <div className="card empty">Няма материали за избраните филтри. Избери „Изчисти“, за да видиш всички записи.</div> : filtered.slice(0, limit).map(item => <article className="card" key={item.id}>
      <div className="actions"><span className="badge">{item.brandName}</span><span className="badge">{item.publishedId ? "Публикувано" : item.draft ? "Чернова" : "Нов материал"}</span></div>
      <p className="muted">{item.sku ? "Shopify · SKU "+item.sku : "Сайт на марката"}</p>
      {item.imageUrl && /^https:\/\//.test(item.imageUrl) && !/logo_site/.test(item.imageUrl) && <img alt={item.title} src={item.imageUrl} loading="lazy" referrerPolicy="no-referrer" style={{width:"100%",height:255,objectFit:"contain",background:"#f7f6f2",borderRadius:12}}/>}
      {item.photos && item.photos.length>1 && <div className="actions">{item.photos.map((src,i)=>
        <button key={src+i} type="button" aria-label={"Снимка "+(i+1)+" · "+item.title} aria-pressed={src===item.imageUrl} disabled={!!busy || !!item.publishedId} style={{padding:2,background:"white",border:src===item.imageUrl?"2px solid #23664f":"2px solid #eee",borderRadius:8,cursor:"pointer"}} onClick={()=>update(item.id,{imageUrl:src})}>
          <img alt="" src={src} width={48} height={48} loading="lazy" referrerPolicy="no-referrer" style={{objectFit:"cover"}}/>
        </button>)}</div>}
      <h3>{item.title}</h3>{!item.sku && item.text && <details><summary>Описание</summary><p>{item.text}</p></details>}<details><summary>Източници</summary><p><a href={item.canonicalUrl} target="_blank" rel="noreferrer">Оригинален източник ↗</a></p>
      {item.imageUrl && <p><a href={item.imageUrl} target="_blank" rel="noreferrer">Снимка от източника ↗</a></p>}</details>
      {item.draft !== undefined && <label className="field">Български текст — може да се редактира<textarea rows={5} value={item.draft} onChange={e => update(item.id, { draft: e.target.value })} /></label>}
      <div className="actions" style={{ marginTop: 12 }}><button className="btn secondary" disabled={!!busy || !!item.publishedId} onClick={() => draft(item)}>{busy === item.id ? "Изчакване…" : item.draft ? "Генерирай отново" : "AI текст на български"}</button>
      {!item.publishedId && <button className="btn secondary" disabled={!!busy || !!seed} onClick={()=>{setSeed({...item});library.current?.showModal();}}>Към библиотеката</button>}
      {item.draft && !item.publishedId && <button className="btn primary" disabled={!!busy} onClick={() => publish(item)}>Публикувай текста във Facebook</button>}
      {!item.publishedId && <button className="btn secondary" disabled={!!busy} onClick={() => update(item.id, { status: "ignored" })}>Пропусни</button>}
      </div></article>)}</div>
    {filtered.length>limit && <button className="btn secondary" type="button" onClick={()=>setLimit(n=>n+24)}>Покажи още {Math.min(24,filtered.length-limit)}</button>}
  </section>;
}
