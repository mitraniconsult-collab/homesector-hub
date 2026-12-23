import {read,save} from "@/lib/emag/LiveService";
import {inspect,type Batch} from "@/lib/emag/Batch";
export const maxDuration=60;
const out=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(){
 const q=await read<Batch>("listing-queue");
 return out({created:q?.created,ids:q?.items.map(b=>b.id),count:q?.items.length||0,until:q?.until||0,attempt:await read("listing-attempt")});
}
export async function POST(req:Request){
 try{
 const {action,codes,approved,finish}=await req.json();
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