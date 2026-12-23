import {read,save} from "@/lib/emag/LiveService";
import {classify} from "@/lib/emag/Categories";
import {discover,supported,inspect,type Batch} from "@/lib/emag/Batch";
export const maxDuration=120;
const out=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(){
 const q=await read<Batch>("listing-queue");
 return out({created:q?.created,ids:q?.items.map(b=>b.id),count:q?.items.length||0,until:q?.until||0,attempt:await read("listing-attempt")});
}
export async function POST(req:Request){
 try{
 const {action,codes,approved,finish}=await req.json();
 if(action==="catalog"){
  const s=await discover();
  const candidates=s.rows.filter(supported);
  const checks=new Map<string,string>();
  const options=new Map<string,string>();
  if(candidates.length){
   const inspection=await inspect(candidates.map(v=>v.ean),undefined,true);
   for(const e of inspection.entries){
    const row=candidates.find(x=>x.ean===e.ean);
    if(e.b?.option)options.set(e.ean,e.b.option);
    checks.set(e.ean,e.b?(row&&e.b.variant===row.variant&&e.b.phrase===row.title&&e.b.sku===row.sku&&classify(row,row.brand)===e.b.category?"ok":"changed"):e.error||"invalid");
   }
  }
  return out({...s,rows:s.rows.map(x=>({...x,supported:supported(x),emag:classify(x,x.brand),option:options.get(x.ean),check:checks.get(x.ean)}))});
 }
 if(action==="auto"){
  const prev=await read<Batch>("listing-queue");
  if(prev?.until)return out({error:"Има неприключена партида."},409);
  const s=await discover();
  if(!("lookup" in s)||s.lookup!=="verified")return out({error:"Няма потвърдена сверка с eMAG."},409);
  const selected=s.rows.filter(x=>x.match==="new"&&supported(x));
  if(!selected.length)return out({error:"Няма нови продукти в свързаните категории."},409);
  const x=await inspect(selected.map(v=>v.ean));
  const items=x.items.filter(b=>selected.some(v=>v.ean===b.ean&&v.variant===b.variant&&v.title===b.phrase&&v.sku===b.sku&&classify(v,v.brand)===b.category));
  if(!items.length)return out({error:"Няма продукти, преминали проверките."},409);
  const latest=await read<Batch>("listing-queue");
  if(latest?.until||latest?.created!==prev?.created)return out({error:"Променена партида."},409);
  const created=Date.now(),until=created+4*3600000;
  await save("listing-queue",{created,until,stamp:x.stamp,items,reserved:[...x.reserved,...items]});
  return out({count:items.length,until});
 }
 if(action==="finish"){
  const prev=await read<Batch>("listing-queue"),file=await read<{time:number;ids:string[]}>("listing-attempt");
  if(!prev||!file||prev.created!==finish||file.time<prev.created||file.ids.join()!==prev.items.map(b=>b.id).join())return out({error:"Няма потвърдено изтегляне на тази партида."},409);
  await save("listing-queue",{...prev,until:0});return out({count:0,until:0});
 }
 if(!["preview","queue"].includes(action)||!Array.isArray(codes)||codes.some(e=>typeof e!=="string"))return out({error:"EAN"},422);
 const x=await inspect(codes);
 if(action==="preview")return out({entries:x.entries});
 if(!x.xml||x.items.length!==codes.length||JSON.stringify(approved)!==JSON.stringify(x.items))return out({error:"Промяна в Shopify. Проверете отново."},409);
 if(x.current&&x.current.until>Date.now())return out({error:"Предишната партида е още активна."},409);
 const created=Date.now(),until=created+4*3600000;
 const q:Batch={created,until,stamp:x.stamp,items:x.items,reserved:[...x.reserved,...x.items]};
 await save("listing-queue",q);
 return out({count:q.items.length,until});
 }catch{return out({error:"Проверете EAN, повторенията и достъпа до Shopify."},422)}
}