import {get,put} from "@vercel/blob";
import {compare,eligible,type Offer,type Meta,type Live,type Decision} from "./LiveRules";
export type Audit={snapshot?:Offer[];stamp:string;time:number;count:number;active:number;meta:Meta[];rows:Decision[]}
export type Scope={prices?:Record<string,string>;snapshot?:Offer[];zeroOnly:boolean;stamp:string;time:number;meta:Meta[];pins:Record<string,string>}
const root="feeds/emag-bg/";
export async function read<T>(name:string):Promise<T|null>{
 const blob=await get(root+name+".json",{access:"private",useCache:false});
 return blob?.statusCode===200?await new Response(blob.stream).json():null
}
export async function save(name:string,v:unknown){
 await put(root+name+".json",JSON.stringify(v),{access:"private",addRandomSuffix:false,allowOverwrite:true,contentType:"application/json",cacheControlMaxAge:60})
}
export type Dispatch={ean:string;sku:string;until:number};
export async function dispatch<T extends Live>(rows:T[]){
 const list=await read<Dispatch[]>("dispatch-bg")??[];
 const map=new Map(list.map(x=>[x.ean,x]));
 for(const v of rows){
   const proof=map.get(v.ean);
   v.dispatchUntil=proof&&proof.sku===v.sku?proof.until:undefined;
 }
}
export async function audit(meta:Meta[],scope?:Scope,snapshot=scope?.snapshot):Promise<Audit>{
 const registry=await read<{uploadedAt:string;offers:Offer[]}>("offer-registry");
 if(!registry||scope&&registry.uploadedAt!==scope.stamp)throw Error("registry");
 // Include the verified new offer until the next complete eMAG registry update.
 const extra={offerId:"3483",ean:"3560232708084",pnk:"D7GVMXYBM",sku:"174973b",status:"1"};
 const append=!snapshot&&scope&&!scope.zeroOnly&&!registry.offers.some(x=>x.offerId===extra.offerId||x.ean===extra.ean||x.pnk===extra.pnk||x.sku.toUpperCase()===extra.sku.toUpperCase())
     &&scope.time<Date.parse("2026-12-20T21:00:00Z");
 const all=snapshot??(append?[...registry.offers,extra]:registry.offers);
 if(append&&scope){
  scope={...scope,pins:{...scope.pins,[extra.offerId]:"52156110897419"}};
  meta=[...meta,{id:extra.offerId,ean:extra.ean,pnk:extra.pnk,stock:12,sale:750,exact:"7.50",min:750,max:825,best:686,fee:18}]
 }
 const offers=eligible(all).filter(o=>!scope||scope.pins[o.offerId]);
 if(!offers.length||scope&&offers.length!==Object.keys(scope.pins).length)throw Error("scope");
 const base=process.env.HUB_WORKER_URL?.replace(/\/$/,""),token=process.env.HUB_WORKER_TOKEN;
 if(!base||!token)throw Error("worker");
 const res=await fetch(base+"/emag/live-bg",{method:"POST",headers:{authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({eans:offers.map(o=>o.ean)}),cache:"no-store",signal:AbortSignal.timeout(85000)});
 if(!res.ok)throw Error("worker "+res.status);
 const data=await res.json() as {rows:Live[];since:number;count:number};
 if(data.count!==offers.length||!data.rows.length||!data.since||Math.abs(Date.now()-data.since*1000)>100000)throw Error("incomplete");
 await dispatch(data.rows);
 // Migrate only the pre-policy scope whose XLSX predates the 12:32 eMAG pull.
 if(scope?.snapshot&&!scope.prices){
   const prior=await read<{stamp:string;rows:Decision[];history?:Decision[]}>("served");
   const by=new Map((prior?.stamp===scope.stamp?prior.history??prior.rows:[]).map(r=>[r.id,r]));
   meta=meta.map(m=>{
     const old=by.get(m.id);
     return old?.price&&old.ean===m.ean&&old.pnk===m.pnk&&old.variant===scope.pins[m.id]?{...m,sale:old.price,exact:old.exact||(old.price/100).toFixed(2)}:m;
   });
 }
 const rows=compare(offers,meta,data.rows);
 if(scope)for(const r of rows)if(scope.pins[r.id]!==r.variant){r.target=null;r.price=null;r.reason="Сменен или отсъстващ вариант"}
 return {snapshot,stamp:registry.uploadedAt,time:Date.now(),count:all.length,active:all.filter(o=>o.status==="1").length,meta,rows}
}

