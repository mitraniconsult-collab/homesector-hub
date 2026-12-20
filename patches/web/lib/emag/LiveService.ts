import {get,put} from "@vercel/blob";
import {compare,eligible,type Offer,type Meta,type Live,type Decision} from "./LiveRules";
export type Audit={stamp:string;time:number;count:number;active:number;meta:Meta[];rows:Decision[]}
export type Scope={zeroOnly:boolean;stamp:string;time:number;meta:Meta[];pins:Record<string,string>}
const root="feeds/emag-bg/";
export async function read<T>(name:string):Promise<T|null>{
 const blob=await get(root+name+".json",{access:"private",useCache:false});
 return blob?.statusCode===200?await new Response(blob.stream).json():null
}
export async function save(name:string,v:unknown){
 await put(root+name+".json",JSON.stringify(v),{access:"private",addRandomSuffix:false,allowOverwrite:true,contentType:"application/json",cacheControlMaxAge:60})
}
export async function audit(meta:Meta[],scope?:Scope):Promise<Audit>{
 const registry=await read<{uploadedAt:string;offers:Offer[]}>("offer-registry");
 if(!registry||scope&&registry.uploadedAt!==scope.stamp)throw Error("registry");
 const all=registry.offers;
 const offers=eligible(all).filter(o=>!scope||scope.pins[o.offerId]);
 if(!offers.length||scope&&offers.length!==Object.keys(scope.pins).length)throw Error("scope");
 const base=process.env.HUB_WORKER_URL?.replace(/\/$/,""),token=process.env.HUB_WORKER_TOKEN;
 if(!base||!token)throw Error("worker");
 const res=await fetch(base+"/emag/live-bg",{method:"POST",headers:{authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({eans:offers.map(o=>o.ean)}),cache:"no-store",signal:AbortSignal.timeout(85000)});
 if(!res.ok)throw Error("worker "+res.status);
 const data=await res.json() as {rows:Live[];since:number;count:number};
 if(data.count!==offers.length||!data.rows.length||!data.since||Math.abs(Date.now()-data.since*1000)>100000)throw Error("incomplete");
 const rows=compare(offers,meta,data.rows);
 if(scope&&rows.some(r=>scope.pins[r.id]!==r.variant))throw Error("identity");
 return {stamp:registry.uploadedAt,time:Date.now(),count:all.length,active:all.filter(o=>o.status==="1").length,meta,rows}
}
