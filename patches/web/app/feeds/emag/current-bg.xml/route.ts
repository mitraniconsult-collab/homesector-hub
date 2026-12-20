import {createHash} from "node:crypto";
import {audit,read,save,type Scope} from "@/lib/emag/LiveService";
import {xml} from "@/lib/emag/LiveRules";
export const maxDuration=120;
export const dynamic="force-dynamic";
export async function GET(req:Request){
 const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"};
 const ref=new URL(req.url).searchParams.get("ref")||"";
 if(createHash("sha256").update(ref).digest("hex")!=="2356ffe8e97707e1daac07565b30d1a36c309fa8a20a297fd89238ab3bfa0675")return new Response(null,{status:404,headers});
 try{
  const s=await read<Scope>("scope");
  if(!s||Date.now()-s.time>7*86400000)throw Error();
  const a=await audit(s.meta,s);
  const rows=a.rows.filter(r=>r.target!==null&&(!s.zeroOnly||r.target===0));
  const prior=await read<{stamp:string;scopeTime:number;rows:typeof rows}>("served");
  if(prior?.stamp===s.stamp&&prior.scopeTime===s.time){
   const prev=new Map(prior.rows.map(r=>[r.id,r]));
   for(const r of rows){
    const old=prev.get(r.id);
    if(old&&r.target===0&&old.price&&old.variant===r.variant){
     r.price=old.price;r.exact=old.exact||undefined;
    }
   }
  }
  const body=xml(rows);
  await save("served",{stamp:a.stamp,scopeTime:s.time,time:a.time,count:rows.length,skipped:a.rows.length-rows.length,rows});
  return new Response(body,{headers:{...headers,"content-type":"application/xml; charset=utf-8"}})
 }catch{return new Response(null,{status:503,headers})}
}