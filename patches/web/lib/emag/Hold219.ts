import {createHash} from "node:crypto";
import {get,put} from "@vercel/blob";
import type {Batch} from "./Batch";

type Attempt={time:number;ids:string[]};
const start=Date.parse("2027-01-01T14:21:06+02:00");
const downloaded=Date.parse("2027-01-01T14:25:26+02:00");
const interval=240*60000;
const idDigest="91292c1adeacc2826339364614cc864964c9400fbede52f23e5c82b0611ee900";
const sameSecond=(value:number,expected:number)=>Number.isSafeInteger(value)&&value>=expected&&value<expected+1000;

// UI timestamps omit milliseconds. The server uses the full persisted values.
export function holdWindow(q:Batch|null,a:Attempt|null){
 if(!q||!a||!sameSecond(q.created,start)||q.until!==q.created+interval||
    !sameSecond(a.time,downloaded)||!Array.isArray(q.items)||!Array.isArray(q.reserved)||
    !Array.isArray(a.ids)||a.ids.length!==219||q.items.length!==219)return null;
 if(q.items.some((x,i)=>x.id!==a.ids[i]||x.category!=="1569"||x.units!==3||x.handlingDays!==10||
    x.brand.toLowerCase()!=="atmosphera"||!x.ean||!x.sku||!x.variant||x.id!=="8"+x.variant.slice(-8)))return null;
 if(new Set(q.items.map(x=>x.ean)).size!==219||
    createHash("sha256").update(JSON.stringify([...a.ids].sort())).digest("hex")!==idDigest)return null;
 const reserved=new Map(q.reserved.map(x=>[x.id,x]));
 if(q.items.some(x=>{
  const r=reserved.get(x.id);
  return !r||r.ean!==x.ean||r.sku!==x.sku||r.variant!==x.variant;
 }))return null;
 return Math.max(q.until,a.time+interval,(q.lastImport||0)+interval);
}

const root="feeds/emag-bg/";
const queue=root+"listing-queue.json";
const attempt=root+"listing-attempt.json";
const archive=root+"archive/1752/2027-01-01T142526-219.json";
const opts={access:"private",addRandomSuffix:false,contentType:"application/json",cacheControlMaxAge:60} as const;
async function snapshot<T>(path:string){
 const b=await get(path,{access:"private",useCache:false});
 if(b?.statusCode!==200||!b.blob.etag)throw Error("missing snapshot");
 return {value:await new Response(b.stream).json() as T,etag:b.blob.etag};
}

// Keep the original payload, attempt, prior import time and every reservation.
// An archive alone never marks a transition: queue CAS commits the hold.
export async function hold219(created:unknown,confirmation:unknown){
 if(confirmation!=="1752-HOLD-219-20270101")throw Error("confirmation");
 const [q,a]=await Promise.all([snapshot<Batch>(queue),snapshot<Attempt>(attempt)]);
 const ready=holdWindow(q.value,a.value);
 if(created!==q.value.created||!ready||Date.now()<ready)throw Error("unavailable");
 const payload=JSON.stringify({feed:1752,status:"unconfirmed",queue:q.value,attempt:a.value});
 const old=await get(archive,{access:"private",useCache:false});
 if(!old)await put(archive,payload,{...opts,allowOverwrite:false});
 else if(old.statusCode!==200||await new Response(old.stream).text()!==payload)throw Error("archive mismatch");
 const saved=await snapshot<unknown>(archive);
 if(JSON.stringify(saved.value)!==payload||(await snapshot<Attempt>(attempt)).etag!==a.etag)throw Error("snapshot changed");
 const held={...q.value,items:[],until:0,hold219:{status:"unconfirmed",at:Date.now(),archive,attemptAt:a.value.time}};
 await put(queue,JSON.stringify(held),{...opts,allowOverwrite:true,ifMatch:q.etag});
 return ready;
}
