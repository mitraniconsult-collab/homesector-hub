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
  if(!s||!Number.isSafeInteger(s.time)||s.time>Date.now()+60000)throw Error();
  const expired=Date.now()-s.time>7*86400000;
  const a=await audit(s.meta,s);
  const rows:typeof a.rows=[];
  const prior=await read<{stamp:string;scopeTime:number;rows:typeof rows;history?:typeof rows}>("served");
  const same=prior?.stamp===s.stamp&&prior.scopeTime===s.time;
  const prev=new Map((same?(prior.history??prior.rows):[]).map(r=>[r.id,r]));
  const held:typeof rows=[];
  for(const r of a.rows){
    const old=prev.get(r.id);
    const known=old&&old.ean===r.ean&&old.pnk===r.pnk&&old.variant===r.variant&&s.pins[r.id]===r.variant;
    if(r.target===null||s.zeroOnly&&r.target!==0){
      held.push(r);continue;
    }
    // Older registry: never add, raise prices or reopen a sold-out offer.
    if(expired&&(!known||!old.price||r.target>0&&(!old.target||old.price!==r.price))){
      held.push({...r,target:null,reason:"Нужна е актуална сверка с eMAG"});continue;
    }
    if(known&&r.target===0&&old.price){
      r.price=old.price;r.exact=old.exact||undefined;
    }
    const pilot=r.id==="217"&&r.pnk==="D6FPKXMBM"&&r.ean==="3560237584263"&&r.variant==="52160251560203"?[6250,6110]:
      r.id==="3351"&&r.pnk==="D9KCMXYBM"&&r.ean==="3560232708046"&&r.variant==="52156101001483"?[1000,962]:null;
    if(pilot&&!expired&&r.target>0&&r.price===pilot[0]&&r.min!==null&&r.min<=pilot[1]&&r.max!==null&&r.max>=pilot[1]&&Date.now()<Date.parse("2026-12-24T14:16:00Z")){
      r.price=pilot[1];r.exact=undefined;r.reason="Buy Button · тест до 24.12.2026 16:16";
    }
    if(pilot&&r.target===0&&r.price===pilot[1]&&Date.now()>=Date.parse("2026-12-24T14:16:00Z")&&r.min!==null&&r.min<=pilot[0]&&r.max!==null&&r.max>=pilot[0]){
      r.price=pilot[0];r.exact=undefined;
    }
    rows.push(r);prev.set(r.id,r)
  }
  const body=xml(rows);
  await save("served",{stamp:a.stamp,scopeTime:s.time,time:a.time,count:rows.length,skipped:held.length,rows,held,expired,history:Array.from(prev.values())});
  return new Response(body,{headers:{...headers,"content-type":"application/xml; charset=utf-8"}})
 }catch{return new Response(null,{status:503,headers})}
}