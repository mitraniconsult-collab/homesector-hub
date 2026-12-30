"use client";
import {useState} from "react";
import {clips} from "@/lib/socialClips";
export default function Videos(){
  const [brand,setBrand]=useState(""),[platform,setPlatform]=useState(""),[term,setTerm]=useState("");
  const filtered=clips.filter(c=>(!platform||c.platform===platform)&&(!brand||c.brand===brand)&&[c.title,...c.codes].join(" ").toLowerCase().includes(term.trim().toLowerCase()));
  return <section><a href="/social/week">← Календар</a><h1>Видеа от марките · {filtered.length}</h1>
    <p>Подбор от 31.12.2026 · Връзки към оригиналните публикации. Преди повторна употреба проверете правата за кадрите, авторите и звука. Видеата не се изпращат към Metricool.</p>
    <div className="card"><h2>5five · подреждане след празниците</h2><p>Органайзер Dressy+ с 16 отделения · SKU 209327 · 6 бр. към 31.12. Другите два кода в клипа нямат отчетена наличност.</p>
    <a target="_blank" rel="noreferrer" href="https://www.tiktok.com/@5five.france/video/7724285474025573671">Виж клипа ↗</a> · <a target="_blank" rel="noreferrer" href="https://homesector.bg/products/%D0%BE%D1%80%D0%B3%D0%B0%D0%BD%D0%B0%D0%B9%D0%B7%D0%B5%D1%80-%D0%B7%D0%B0-%D1%87%D0%B5%D0%BA%D0%BC%D0%B5%D0%B4%D0%B6%D0%B5-5five-dressy-16-%D0%BE%D1%82%D0%B4%D0%B5%D0%BB%D0%B5%D0%BD%D0%B8%D1%8F-31x31-cm-%D0%B1%D0%B5%D0%B6%D0%BE%D0%B2">Виж продукта ↗</a></div>
    <div className="actions" style={{margin:"22px 0"}}>
    <select aria-label="Марка" onChange={e=>setBrand(e.target.value)}><option value="">Всички марки</option><option>Atmosphera</option><option>5five</option><option>Hespéride</option></select>
    <select aria-label="Мрежа" onChange={e=>setPlatform(e.target.value)}><option value="">Всички мрежи</option><option>TikTok</option><option>Instagram</option></select>
    <input placeholder="Тема или код" aria-label="Тема или код" onChange={e=>setTerm(e.target.value)}/></div>
    <div className="grid cards">{filtered.map(c=><article key={c.url} className="card">
      <small>{c.brand} · {c.platform}</small><h3>{c.title}</h3>
      {!!c.codes.length&&<p>SKU · {c.codes.join(", ")}</p>}
      <a target="_blank" rel="noreferrer" href={c.url}>Отвори оригинала ↗</a>
    </article>)}</div></section>;
}