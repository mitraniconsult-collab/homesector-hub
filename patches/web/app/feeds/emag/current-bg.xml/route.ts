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
  const rows:import("@/lib/emag/LiveRules").Decision[]=[];
  const prior=await read<{stamp:string;scopeTime:number;rows:typeof rows;history?:typeof rows}>("served");
  const same=prior?.stamp===s.stamp&&prior.scopeTime===s.time;
  const prev=new Map((same?(prior.history??prior.rows):[]).map(r=>[r.id,r]));
  // Once served, keep the exact market price until a fresh review. Never reuse
  // a stale zero stock baseline to skip a subsequent sell-out or expired promise.
  const baseline=s.meta.map(m=>{
    const old=prev.get(m.id);
    if(!old?.price||old.ean!==m.ean||old.pnk!==m.pnk||s.pins[m.id]!==old.variant)return m;
    // A feed read is not an import receipt. Repeat the zero while the last
    // observed or supplied stock was positive, including on eMAG's second fetch.
    const stock=old.target===0?(old.stock||m.stock):(old.target??m.stock);
    return {...m,stock,sale:old.price,exact:old.exact||(old.price/100).toFixed(2),verifiedAt:undefined};
  });
  const a=await audit(baseline,s);
  const held:typeof rows=[];
  for(const r of a.rows){
    const old=prev.get(r.id);
    const known=old&&old.ean===r.ean&&old.pnk===r.pnk&&old.variant===r.variant&&s.pins[r.id]===r.variant;
    if(r.target===null||s.zeroOnly&&r.target!==0){
      held.push(r);continue;
    }
    if(r.target>0&&s.prices&&s.prices[r.id]!==r.exact){
      held.push({...r,target:null,reason:"Променена цена след проверката"});continue;
    }
    // Older registry: never add, raise prices or reopen a sold-out offer.
    if(expired&&(!known||!old.price||r.target>0&&(!old.target||old.price!==r.price))){
      held.push({...r,target:null,reason:"Нужна е актуална сверка с eMAG"});continue;
    }
    if(known&&r.target===0&&old.price){
      r.price=old.price;r.exact=old.exact||undefined;
    }
    rows.push(r);prev.set(r.id,r)
  }
  const body=xml(rows);
  await save("served",{stamp:a.stamp,scopeTime:s.time,time:a.time,count:rows.length,skipped:held.length,rows,held,expired,history:Array.from(prev.values())});
  return new Response(body,{headers:{...headers,"content-type":"application/xml; charset=utf-8"}})
 }catch{return new Response(null,{status:503,headers})}
}
