import {audit,read,save,type Audit,type Scope,type Dispatch} from "@/lib/emag/LiveService";
import {valid,market,type Offer,type Meta} from "@/lib/emag/LiveRules";
import * as XLSX from "xlsx";
export const maxDuration=120;
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private,no-store"}});
function checkAge(name:string){
 const stamp=name.match(/^update-offer-price-stock-(\d{4}-\d\d-\d\d)-(\d\d)-(\d\d)-(\d\d)-/i);
 const date=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Sofia",dateStyle:"short",timeStyle:"medium"}).format(new Date());
 const age=stamp?Date.parse(date.replace(" ","T")+"Z")-Date.parse(stamp[1]+"T"+stamp.slice(2,5).join(":")+"Z"):NaN;
 if(!Number.isFinite(age)||age>4*3600000||age< -300000)throw Error("date");
}
function parse(file:File,b:ArrayBuffer){
 checkAge(file.name);
 const sheet=XLSX.read(Buffer.from(b),{type:"buffer",sheets:"оферти"}).Sheets["оферти"];
 const rows=XLSX.utils.sheet_to_json<string[]>(sheet,{header:1,defval:"",raw:false});
 const cols="part_number_key ean vendor_ext_id sale_price vat_rate status offer_currency stock min_sale_price max_sale_price best_sale_price current_stock stock_2p fulfillment_type part_number handling_time".split(" ");
 const idx=cols.map(k=>rows[2].indexOf(k));
 if(idx.includes(-1))throw Error("columns");
 return validateRows(rows.slice(5).map(row=>idx.map(i=>String(row[i]??"").trim())));
}
function validateRows(rows:string[][]){
 if(!Array.isArray(rows)||!rows.length||rows.length>30000)throw Error("format");
 const meta:Meta[]=[],snapshot:Offer[]=[],seen=new Set<string>();
 for(const row of rows){
   if(!Array.isArray(row)||![15,16,19].includes(row.length)||!row.every(cell=>typeof cell==="string"&&cell.length<256))throw Error("format");
   const [pnk,ean,id,sale,vat,status,currency,stock,min,max,best,current,fbe,fulfillment,sku,handling,buy,fee,checked]=row;
   if(!id)continue;
   if(!/^\d+$/.test(id)||seen.has(id))throw Error("ID");
   if(!pnk||!sku||!status)throw Error("identity");
   seen.add(id);
   snapshot.push({offerId:id,pnk,sku,ean,status});
   if(status!=="1"||currency!=="EUR"||Number(vat.replace(",","."))!==0.2||fulfillment!=="3P"||!fbe||Number(fbe)!==0||!/^\d+$/.test(current)||current!==stock)continue;
   if(buy&&(!/^\d{1,4}\/\d{1,4}$/.test(buy)||Number(buy.split("/")[0])<1||Number(buy.split("/")[0])>Number(buy.split("/")[1])||!Number.isSafeInteger(Number(checked))||Number(checked)>Date.now()||Date.now()-Number(checked)>14400000||!(Number(fee)>0&&Number(fee)<100)))throw Error("format");
   meta.push({id,ean,pnk,handling:/^\d+$/.test(handling||"")?Number(handling):undefined,buy:buy||undefined,fee:buy?Number(fee):undefined,verifiedAt:buy?Number(checked):undefined,stock:Number(current),lo:min,hi:max,exact:sale,sale:market(sale),min:market(min,"min"),max:market(max,"max"),best:market(best)})
 }
 if(!meta.length)throw Error("format");
 return {meta,snapshot}
}
export async function GET(){
 try{
  const a=await read<Audit>("audit"),s=await read<Scope>("scope"),last=await read<{time:number;count:number}>("served");
  const dispatch=await read<Dispatch[]>("dispatch-bg")??[];
  return reply({dispatch,audit:a?{...a,meta:undefined,snapshot:undefined}:null,enabled:s?Object.keys(s.pins).length:0,last})
 }catch{return reply({error:"Грешка при четене."},503)}
}
export async function POST(req:Request){
 try{
  const body=await req.formData(),act=body.get("action"),file=body.get("file");
  if(act==="dispatch"){
    const rows=JSON.parse(String(body.get("proof")));
    if(!Array.isArray(rows)||rows.length>20000)throw Error("format");
    const seen=new Set<string>();
    const list:Dispatch[]=rows.map(row=>{
      if(!Array.isArray(row)||row.length!==3||!row.every(x=>typeof x==="string"))throw Error("format");
      const [ean,sku,date]=row,until=Date.parse(date);
      if(!valid(ean)||seen.has(ean)||!sku.trim()||sku.length>100||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{3})?)?(Z|[+-]\d{2}:\d{2})$/.test(date)||!Number.isFinite(until)||until<=Date.now())throw Error("format");
      seen.add(ean);return {ean,sku,until};
    });
    const previous=await read<Dispatch[]>("dispatch-bg")??[];
    if(JSON.stringify(previous)!==body.get("previous"))throw Error("stale");
    await save("dispatch-bg",list);return reply({ok:true});
  }
  if(act==="append"){
    // Append only newly confirmed active 3P offers. Do not renew price verification or
    // change the pins/terms of any existing entry, even if its stock has changed.
    const scope=await read<Scope>("scope"),prior=await read<Audit>("audit");
    if(!scope?.snapshot||!scope.prices||scope.zeroOnly||!prior?.snapshot||scope.stamp!==prior.stamp||
       scope.time!==prior.time||Number(body.get("time"))!==scope.time||Date.now()-scope.time>7*86400000||
       Number(body.get("count"))!==Object.keys(scope.pins).length)throw Error("stale");
    const additions=JSON.parse(String(body.get("additions")));
    if(!Array.isArray(additions)||!additions.length||additions.length>50)throw Error("format");
    const registry=await read<{offers:Offer[]}>("offer-registry");
    if(!registry?.offers?.length)throw Error("registry");
    const known=[...registry.offers,...prior.snapshot,...scope.snapshot];
    const raw:string[][]=[],variants=new Map<string,string>();
    for(const entry of additions){
     if(!Array.isArray(entry)||entry.length!==10||entry.some(x=>typeof x!=="string"||!x.trim()||x!==x.trim()))throw Error("format");
     const [id,ean,pnk,sku,variant,stock,sale,min,max,fee]=entry;
     if(!valid(ean)||!/^\d{1,15}$/.test(id)||!/^\d{9,19}$/.test(variant)||!/^([A-Z0-9]){6,20}$/.test(pnk)||
       !/^[1-9]\d{0,3}$/.test(stock)||!/^\d+(?:\.\d{1,2})?$/.test(fee)||!(+fee>0&&+fee<100)||
       variants.has(ean)||Object.values(scope.pins).includes(variant)||[...variants.values()].includes(variant)||
       known.some(o=>o.offerId===id||o.ean===ean||o.pnk===pnk||o.sku.toUpperCase()===sku.toUpperCase()))throw Error("identity");
     variants.set(ean,variant);known.push({offerId:id,ean,pnk,sku,status:"1"});
     raw.push([pnk,ean,id,sale,"0.2","1","EUR",stock,min,max,"0",stock,"0","3P",sku,"1"]);
    }
    const {meta,snapshot}=validateRows(raw);
    meta.forEach((v,i)=>{v.fee=Number(additions[i][9])});
    const fresh=await audit(meta,undefined,snapshot);
    if(fresh.stamp!==scope.stamp||fresh.rows.length!==raw.length||fresh.rows.some((r,i)=>
      r.id!==meta[i].id||r.variant!==variants.get(r.ean)||r.target!==meta[i].stock||r.exact!==meta[i].exact||
      r.reason!=="Запазена цена eMAG"||!r.gross||Math.round(Number(r.exact)*120)!==Math.round(r.gross*5/4)))throw Error("stale");
    const pins={...scope.pins},prices={...scope.prices};
    for(const r of fresh.rows){pins[r.id]=r.variant;prices[r.id]=r.exact!}
    const updated:Scope={...scope,pins,prices,meta:[...scope.meta,...meta],snapshot:[...scope.snapshot,...snapshot]};
    const log:Audit={...prior,count:prior.count+raw.length,active:prior.active+raw.length,meta:[...prior.meta,...meta],
      snapshot:[...prior.snapshot,...snapshot],rows:[...prior.rows,...fresh.rows]};
    if(JSON.stringify(scope)!==JSON.stringify(await read<Scope>("scope"))||
       JSON.stringify(prior)!==JSON.stringify(await read<Audit>("audit")))throw Error("stale");
    await save("audit-"+prior.time+"-append-"+Object.keys(pins).length,log);
    await save("scope",updated);
    await save("audit",log);
    return reply({ok:true});
  }
  if(act==="stop"){await save("scope",null);return reply({ok:true})}
  if(act==="enable"){
    const a=await read<Audit>("audit");
    if(!a||Number(body.get("time"))!==a.time||Date.now()-a.time>900000)throw Error("stale");
    const rows=a.rows.filter(r=>r.target!==null&&(body.get("kind")==="all"||r.target===0));
    if(!rows.length)throw Error("empty");
    const pins=Object.fromEntries(rows.map(r=>[r.id,r.variant]));
    const prices=Object.fromEntries(rows.map(r=>[r.id,r.exact||(Number(r.price)/100).toFixed(2)]));
    const s:Scope={prices,snapshot:a.snapshot?.filter(o=>pins[o.offerId]),zeroOnly:body.get('kind')!=='all',stamp:a.stamp,time:a.time,pins,meta:a.meta.filter(m=>pins[m.id])};
    const fresh=await audit(s.meta,s);
    const targets=new Map(rows.map(r=>[r.id,r]));
    if(fresh.rows.some(r=>r.target!==targets.get(r.id)?.target||r.price!==targets.get(r.id)?.price||r.exact!==targets.get(r.id)?.exact))throw Error("stale");
    await save("audit-"+a.time,a);
    await save("scope",s);return reply({ok:true})
  }
  if(act!=="audit")throw Error("action");
  let meta:Meta[]=[],snapshot:Offer[]|undefined;
  if(file instanceof File&&file.size>0){
    if(file.size>4000000)throw Error("size");
    ({meta,snapshot}=parse(file,await file.arrayBuffer()));
  }else if(body.get("manual")){
   const raw=JSON.parse(String(body.get("manual")));
   if(raw?.format==="emag-bg-offers-v1"){
    checkAge(String(raw.name));
    ({meta,snapshot}=validateRows(raw.rows));
   }else{
   if(!Array.isArray(raw)||raw.length>2000)throw Error("format");
   meta=raw.map(x=>{
    if(!Array.isArray(x)||x.length<7||!x.slice(0,3).every(v=>typeof v==="string")||!Number.isInteger(x[3]))throw Error("format");
    return {id:x[0],ean:x[1],pnk:x[2],stock:x[3],lo:String(x[5]),hi:String(x[6]),exact:String(x[4]),sale:market(x[4]),min:market(x[5],"min"),max:market(x[6],"max"),best:market(x[7]),fee:typeof x[8]==="number"?x[8]:undefined,buy:typeof x[9]==="string"?x[9]:undefined}
   })
   }
  }
  const a=await audit(meta,undefined,snapshot);await save("audit",a);
  return reply({ok:true})
 }catch(e){const code=e instanceof Error?e.message:"";
 return reply({error:"Проверката е спряна. "+(/^(date|columns|format|size|ID|stale|empty|worker( \d+)?|registry|scope|incomplete|identity|duplicate)$/.test(code)?code:"Проверете файла и връзката със Shopify.")},422)}
}

