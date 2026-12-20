import {createHash} from "node:crypto";
import {read,save} from "@/lib/emag/LiveService";
import {listings,reviewed,type Item} from "@/lib/emag/ListingRules";
import type {Offer} from "@/lib/emag/LiveRules";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function GET(req:Request){
 const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"};
 const ref=new URL(req.url).searchParams.get("ref")||"";
 if(createHash("sha256").update(ref).digest("hex")!=="ccf0de9882c4b6dade35a1f4872e772a75f7dfda16b782520dcac7802b000a41"||Date.now()>Date.parse("2026-12-21T18:00:00Z"))return new Response(null,{status:404,headers});
 try{
   const registry=await read<{offers:Offer[]}>("offer-registry");
   const base=process.env.HUB_WORKER_URL?.replace(/\/$/,""),token=process.env.HUB_WORKER_TOKEN;
   if(!registry||!base||!token)throw Error("configuration");
   const r=await fetch(base+"/emag/live-bg",{method:"POST",cache:"no-store",headers:{authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({details:true,eans:reviewed.map(x=>x.ean)}),signal:AbortSignal.timeout(45000)});
   if(!r.ok)throw Error("worker");
   const data=await r.json() as {rows:Item[];since:number;count:number};
   if(!data.since||Math.abs(Date.now()-1000*data.since)>60000||data.count!==reviewed.length)throw Error("read");
   const xml=listings([...registry.offers,{offerId:"3483",ean:"3560232708084",pnk:"D7GVMXYBM",sku:"174973b",status:"1"}],data.rows);
   await save("listing-attempt",{time:Date.now(),ids:reviewed.map(x=>x.id)});
   return new Response(xml,{headers:{...headers,"content-type":"application/xml; charset=utf-8","content-length":String(Buffer.byteLength(xml,"utf8"))}})
 }catch(e){console.warn("eMAG listing check",e instanceof Error&&/^(identity|product|configuration|commercial|content|read|worker)$/.test(e.message)?e.message:"unavailable");return new Response(null,{status:503,headers})}
}