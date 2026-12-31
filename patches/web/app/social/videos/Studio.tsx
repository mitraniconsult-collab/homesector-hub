"use client";
import {useState,useRef,useEffect} from "react";
const scenes=[
["C","След Коледа","Откъде да започнем?","От едно чекмедже."],
["A","01   /   ПОДГОТОВКА","Измери чекмеджето.","Dressy+ е 31 × 31 × 10 см."],
["B","02   /   ПОДРЕЖДАНЕ","Навий всеки чифт.","16 отделения за чорапи и бельо."],
["D","03   /   РЕЗУЛТАТ","Всичко се вижда.","И двата чорапа са на мястото си."],
["C","5five   /   Dressy+","Край на търсенето.","Виж органайзера в homesector.bg"]];
export default function Studio(){
 const canvas=useRef<HTMLCanvasElement>(null);
 const [busy,setBusy]=useState(false),[url,setUrl]=useState(""),[msg,setMsg]=useState("");
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url]);
 async function create(){
 setBusy(true);setMsg("Зареждане на снимките…");setUrl("");
 let stream:MediaStream|undefined;
 try{
 const el=canvas.current!,g=el.getContext("2d")!;
 const photos=await Promise.all(scenes.map(async ([id])=>{const im=new Image();im.src="/social/videos/photo?id="+id;await im.decode();return im}));
 const mimeType=["video/mp4","video/webm;codecs=vp8","video/webm"].find(m=>MediaRecorder.isTypeSupported(m));
 if(!mimeType)throw Error();
 stream=el.captureStream(30);
 const rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:5500000}),chunks:Blob[]=[];
 rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
 await new Promise<void>((resolve,reject)=>{
 rec.onstop=()=>resolve();rec.onerror=()=>reject();
 rec.start();const start=performance.now();
 function frame(){
 if(rec.state==="inactive")return;
 if(document.hidden||!el.isConnected){reject();rec.stop();return}
 const t=(performance.now()-start)/1000,i=Math.min(4,Math.floor(t/3.6)),s=scenes[i],w=1080+25*(t-i*3.6);
 g.fillStyle="#f8f5ee";g.fillRect(0,0,1080,1920);
 g.save();g.beginPath();g.rect(0,214,1080,1080);g.clip();g.drawImage(photos[i],540-w/2,754-w/2,w,w);g.restore();
 g.fillStyle="#143c34";g.fillRect(0,1294,1080,626);g.font="bold 48px Arial";g.fillText("HOMESECTOR",80,155);g.fillText("5five",850,155);
 g.fillStyle="#f0c797";g.fillRect(0,1288,1080,6);g.font="36px Arial";g.fillText(s[1],80,1390);
 g.fillStyle="#fff";g.font="bold 72px Arial";g.fillText(s[2],80,1490,890);g.font="46px Arial";g.fillText(s[3],80,1580,890);
 if(t<18)requestAnimationFrame(frame);else rec.stop();
 }
 setMsg("Монтаж · оставете раздела отворен за 18 сек.");frame();
 });
 if(!chunks.length)throw Error();
 setUrl(URL.createObjectURL(new Blob(chunks,{type:mimeType})));setMsg(mimeType.includes("mp4")?"mp4":"webm");
 }catch{setMsg("Монтажът прекъсна. Проверете връзката и опитайте в активен раздел в Chrome.")}finally{stream?.getTracks().forEach(t=>t.stop());setBusy(false)}
 }
 return <div className="card"><h3>Монтаж с български надписи · Dressy+</h3><p>18 сек. без звук от официалните снимки на 5five. Само за преглед.</p>
 <button type="button" disabled={busy} onClick={create}>Създай видео от снимките</button>
 <canvas ref={canvas} width="1080" height="1920" style={{width:240,maxWidth:"100%",display:busy?"block":"none"}}/>
 {url?<div><video style={{width:260,maxWidth:"100%"}} src={url} controls playsInline/><p><a download={"5five-Dressy-BG."+msg} href={url}>Изтегли видео (.{msg})</a></p></div>:<p role="status">{msg}</p>}</div>
}