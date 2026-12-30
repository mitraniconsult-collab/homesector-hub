import {read,save} from "@/lib/emag/LiveService";
import {hasMarginFloor} from "@/lib/emag/ListingRules";
import {classify} from "@/lib/emag/Categories";
import {discover,supported,inspect,type Batch} from "@/lib/emag/Batch";
export const maxDuration=120;
const out=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
// eMAG.bg feed 1752 confirmed a four-hour interval in its 23 Dec feed_start report.
const nextWindow=(q:Batch|null)=>Math.max(q?.lastImport||0,Date.parse("2026-12-23T14:24:13Z"))+240*60000;
const cooling=(q:Batch|null)=>Date.now()<nextWindow(q);
const waitMessage=()=>out({error:"Фийд №1752 е в четиричасовия интервал след предходния импорт."},409);
export async function GET(){
 const q=await read<Batch>("listing-queue");
 return out({next:nextWindow(q),created:q?.created,ids:q?.items.map(b=>b.id),count:q?.items.length||0,until:q?.until||0,attempt:await read("listing-attempt")});
}
export async function POST(req:Request){
 try{
 const {action,codes,approved,finish}=await req.json();
 if(action==="draftReview"){
  const q=await read<Batch>("listing-queue");
  if(!q?.until||q.created!==finish)return out({error:"Няма съвпадаща партида."},409);
  const x=await inspect(q.items.map(b=>b.ean),q.items,true);
  return out({rows:x.entries.map((e,i)=>({ean:e.ean,id:q.items[i].id,title:q.items[i].phrase,category:q.items[i].category,details:e.details,error:e.error||e.reviewReason}))});
 }
 if(action==="catalog"){
  const s=await discover();
  const candidates=s.rows.filter(supported);
  const info=new Map<string,import("@/lib/emag/Characteristics").Result>();
  const prices=new Map<string,number>();
  const checks=new Map<string,string>();
  const options=new Map<string,string>();
  let schemas:import("@/lib/emag/Characteristics").Schemas={};
  if(candidates.length){
   const inspection=await inspect(candidates.map(v=>v.ean),undefined,true,false,true);
   schemas=inspection.schemas;
   for(const e of inspection.entries){
    if(e.details)info.set(e.ean,e.details);
    const row=candidates.find(x=>x.ean===e.ean);
    if(e.b&&hasMarginFloor(e.ean,e.b.variant))prices.set(e.ean,e.b.gross);
    if(e.b?.option)options.set(e.ean,e.b.option);
    checks.set(e.ean,e.b?(row&&e.b.variant===row.variant&&e.b.phrase===row.title&&e.b.sku===row.sku&&classify(row,row.brand)===e.b.category?(e.details?.ready&&!e.reviewReason?"ok":"deferred"):"changed"):e.error||"invalid");
   }
  }
  return out({...s,schemas,rows:s.rows.map(x=>({...x,supported:supported(x),emag:classify(x,x.brand),option:options.get(x.ean),check:checks.get(x.ean),emagGross:prices.get(x.ean),details:info.get(x.ean)}))});
 }
 if(action==="auto"){
  const prev=await read<Batch>("listing-queue");
  if(prev?.until)return out({error:"Има неприключена партида."},409);
  if(cooling(prev))return waitMessage();
  const s=await discover();
  if(!("lookup" in s)||s.lookup!=="verified")return out({error:"Няма потвърдена сверка с eMAG."},409);
  const selected=s.rows.filter(x=>x.match==="new"&&supported(x));
  if(!selected.length)return out({error:"Няма нови продукти в свързаните категории."},409);
  const x=await inspect(selected.map(v=>v.ean),undefined,false,false,true);
  const items=x.items.filter(b=>selected.some(v=>v.ean===b.ean&&v.variant===b.variant&&v.title===b.phrase&&v.sku===b.sku&&classify(v,v.brand)===b.category));
  if(!items.length)return out({error:"Няма продукти, преминали проверките."},409);
  const latest=await read<Batch>("listing-queue");
  if(latest?.until||latest?.created!==prev?.created)return out({error:"Променена партида."},409);
  const created=Date.now(),until=created+4*3600000;
  await save("listing-queue",{lastImport:prev?.lastImport,created,until,stamp:x.stamp,items,reserved:[...x.reserved,...items]});
  return out({count:items.length,until});
 }
 if(action==="retryRejected"){
  const prev=await read<Batch>("listing-queue");
  const file=await read<{time:number;ids:string[]}>("listing-attempt");
  const conflict=(reason:string)=>out({error:"Спряно повторение · "+reason},409);
  if(!prev?.until||prev.created!==finish||Date.now()<prev.until||!prev.items.length||
     !file||!Number.isSafeInteger(file.time)||file.time<prev.created||file.time>=prev.until||
     file.ids.join()!==prev.items.map(b=>b.id).join())return conflict("Датата или списъкът на изтеглените продукти не съвпадат.");
  if(cooling(prev)||Date.now()<file.time+240*60000)return waitMessage();
  const codesRetry=prev.items.map(b=>b.ean);
  const x=await inspect(codesRetry,prev.items,false,true);
  const problems=x.entries.filter(e=>!e.b).map(e=>e.ean+" "+(e.error||"invalid"));
  if(problems.length)return conflict(problems.join(", "));
  if(x.stamp!==prev.stamp)return conflict("Регистърът е променен.");
  if(!x.xml||x.current?.created!==finish||x.items.length!==prev.items.length)return conflict("Продуктите са променени или липсва XML.");
  const changes=x.items.flatMap((item,i)=>item.gross===prev.items[i].gross?[]:[{sku:item.sku,ean:item.ean,from:prev.items[i].gross,to:item.gross}]);
  if((changes.length||approved?.length)&&JSON.stringify(approved)!==JSON.stringify(changes))return out({changes});
  const latest=await read<Batch>("listing-queue");
  const attempt=await read<{time:number}>("listing-attempt");
  if(latest?.created!==finish||latest?.until!==prev.until||attempt?.time!==file.time)return conflict("Конкурентна промяна на партидата.");
  const created=Date.now(),until=created+240*60000;
  await save("listing-queue",{...prev,items:x.items,reserved:prev.reserved.map(b=>x.items.find(i=>i.id===b.id&&i.ean===b.ean)??b),created,until});
  return out({count:prev.items.length,until,created,ids:file.ids});
 }
 if(action==="finish"){
  const prev=await read<Batch>("listing-queue"),file=await read<{time:number;ids:string[]}>("listing-attempt");
  if(!prev?.until||!file||prev.created!==finish||file.time<prev.created||file.ids.join()!==prev.items.map(b=>b.id).join())return out({error:"Няма потвърдено изтегляне на тази партида."},409);
  const done={...prev,until:0,lastImport:file.time};await save("listing-queue",done);return out({count:0,until:0,next:nextWindow(done)});
 }
 if(!["preview","queue"].includes(action)||!Array.isArray(codes)||codes.some(e=>typeof e!=="string"))return out({error:"EAN"},422);
 const x=await inspect(codes);
 if(action==="preview")return out({entries:x.entries});
 if(!x.xml||x.items.length!==codes.length||JSON.stringify(approved)!==JSON.stringify(x.items))return out({error:"Промяна в Shopify. Проверете отново."},409);
 if(x.current?.until)return out({error:"Предишната партида не е приключена."},409);
 if(cooling(x.current))return waitMessage();
 const created=Date.now(),until=created+4*3600000;
 const q:Batch={lastImport:x.current?.lastImport,created,until,stamp:x.stamp,items:x.items,reserved:[...x.reserved,...x.items]};
 await save("listing-queue",q);
 return out({count:q.items.length,until});
 }catch{return out({error:"Проверете EAN, повторенията и достъпа до Shopify."},422)}
}
