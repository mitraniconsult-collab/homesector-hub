export type Row={offer:string;pnk:string;ean:string;code:string;shopSku?:string;variant?:string;title?:string;available?:number;gross?:string;net?:string;reason:string;different?:boolean;target?:number;index?:number};
export type Entry={offerId:string;pnk:string;ean:string;sku:string;status:string};
export type Result={phase:string;run?:string;uploadedAt?:string;rows?:Row[];scanned?:number;active?:number;unlinked?:number;categories?:number;different?:number;finished?:number;summary?:Record<string,number>};
export function parity(gross="",net=""){
  // EUR cents and ten-thousandths. Keep all intermediate products exact.
  if(!/^\d{1,9}(\.\d{1,2})?$/.test(gross)||!/^\d{1,9}\.\d{4}$/.test(net))return false;
  const [whole,fraction=""]=gross.split(".");
  const cents=Number(whole)*100+Number(fraction.padEnd(2,"0"));
  const units=Number(net.replace(".",""));
  return cents>0 && Math.round(cents*250/3)===units && Math.round(units*3/250)===cents;
}
export function checkOffers(report:Result,registry:Entry[]){
 const rows=report.rows||[];
 const lookup=new Map(registry.map(x=>[x.offerId,x]));
 const seen=new Set<string>(), variants=new Set<string>();
 const keys=new Map<string,number>();
 const ready:Row[]=[],zeros:Row[]=[],excluded:Row[]=[];
 const live=new Set<string>();
 if(!rows.length||rows.length!==registry.length||lookup.size!==rows.length)throw Error("registry");
 for(const r of rows)for(const k of ["e"+r.ean,"p"+r.pnk])keys.set(k,(keys.get(k)||0)+1);
 for(const r of rows){
   const o=lookup.get(r.offer);
   if(!o||seen.has(r.offer)||o.pnk!==r.pnk||o.ean!==r.ean||o.sku!==r.code)throw Error("identity");
   seen.add(r.offer);
   if(o.status==="1")live.add(r.offer);
   if(!["ready","empty","offline"].includes(r.reason)){excluded.push(r);continue;}
   if(!r.variant||variants.has(r.variant)||!r.pnk||!r.code||!/^\d+$/.test(r.offer)||
      !/^(?:\d{8}|\d{12,14})$/.test(r.ean)||keys.get("e"+r.ean)!==1||keys.get("p"+r.pnk)!==1||
      [...r.ean].reverse().reduce((s,c,i)=>s+Number(c)*(i%2?3:1),0)%10)throw Error("duplicate or invalid");
   variants.add(r.variant);
   if(r.reason==="ready"){
     if(!parity(r.gross,r.net)||!Number.isSafeInteger(r.available)||Number(r.available)<=0||r.index!==ready.length||r.target!==undefined)throw Error("price or stock");
     ready.push(r);
   }else{
     if(r.target!==0||(r.reason==="empty"&&(!Number.isSafeInteger(r.available)||Number(r.available)>0)))throw Error("stock");
     zeros.push(r);
   }
 }
 const s=report.summary||{};
 if(ready.length!==(s.ready||0)||zeros.length!==(s.empty||0)+(s.offline||0))throw Error("count");
 return {ready,zeros,excluded,live};
}
export function offerXml(rows:Row[],zero:boolean){
 if(!rows.length)throw Error("empty export");
 const escape=(s:string)=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
 const lines=rows.map(r=>{
   if(zero ? r.target!==0||!["empty","offline"].includes(r.reason) :
       r.reason!=="ready"||!parity(r.gross,r.net)||!Number.isSafeInteger(r.available)||Number(r.available)<=0)throw Error("wrong group");
   const fields:Record<string,string>={vendor_ext_id:r.offer,part_number_key:r.pnk,part_number:r.code,ean:r.ean};
   if(!zero){fields.price_gross_eur=r.gross!;fields.sale_price=r.net!;}
   fields.stock=zero?"0":String(r.available);
   return "<offer>"+Object.entries(fields).map(([k,v])=>"<"+k+">"+escape(v)+"</"+k+">").join("")+"</offer>";
 });
 return '<?xml version="1.0" encoding="UTF-8"?>\n<offers>\n'+lines.join("\n")+'\n</offers>';
}
