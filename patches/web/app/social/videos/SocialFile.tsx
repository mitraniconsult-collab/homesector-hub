"use client";
import {useEffect,useState} from "react";
import {silentMp4} from "./silent";

export default function SocialFile(){
 const [clip,setClip]=useState<{url:string;name:string}|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>()=>{if(clip) URL.revokeObjectURL(clip.url)},[clip]);
 async function convert(file:File){
  setClip(null);setError("");setBusy(true);
  try{
   if(file.size>128*1024*1024)throw Error();
   const bytes=silentMp4(await file.arrayBuffer());
   setClip({name:file.name.replace(/\.mp4$/i,"")+"-silent.mp4",url:URL.createObjectURL(new Blob([bytes],{type:"video/mp4"}))});
  }catch{setError("Неуспешна обработка. Изберете стандартен нефрагментиран MP4 до 128 MB.")}
  finally{setBusy(false)}
 }
 return <details className="card">
  <summary>Instagram и TikTok · премахване на звука от MP4</summary>
  <p>Отворете оригинала от картата. Ако авторът позволява изтегляне, запазете видеото през приложението. Изберете тук файл, за който имате права за обработка.</p>
  <p>Браузърът отделя само картината без прекодиране. Файлът остава на устройството ви. Премахват се и говорът и околният звук.</p>
  <input aria-label="Оригинален MP4" style={{maxWidth:"100%"}} type="file" accept=".mp4,video/mp4" disabled={busy} onChange={e=>{
   const file=e.currentTarget.files?.[0];e.currentTarget.value="";if(file)void convert(file);
  }}/>
  {busy&&<p role="status">Обработка…</p>}
  {error&&<p role="alert">{error}</p>}
  {clip&&<div><video style={{maxWidth:"100%",maxHeight:480}} controls playsInline src={clip.url} onError={()=>{setClip(null);setError("Видеото не може да се възпроизведе в този браузър.")}}/><p><a download={clip.name} href={clip.url}>Изтегли MP4 без звук</a></p></div>}
 </details>
}