import {plan1752} from "@/lib/emag/Plan1752";
import {hold219,holdWindow,HoldError,hold865263,protected865263,partialWindow} from "@/lib/emag/Hold219";
import {createHash,randomUUID} from "node:crypto";
import {read,save} from "@/lib/emag/LiveService";
import {hasMarginFloor} from "@/lib/emag/ListingRules";
import {classify} from "@/lib/emag/Categories";
import {discover,supported,inspect,type Batch} from "@/lib/emag/Batch";
export const maxDuration=120;
type Staged={ean:string;variant:string;sku:string;category:string;units?:number;gross?:number;check:string;label?:string;attributes?:[number,string[]][];missing?:string[]};
type Stage={key:string;finished:number;total:number;parts:Record<string,Staged[]>};
function attributeKey(fields:Staged["attributes"]){
 if(!Array.isArray(fields)||!fields.length)return;
 const seen=new Set<number>();
 const sorted:[number,string[]][]=[];
 for(const field of fields){
  if(!Array.isArray(field)||field.length!==2)return;
  const [id,values]=field;
  if(!Number.isSafeInteger(id)||id<=0||seen.has(id)||!Array.isArray(values)||!values.length||
     values.some(value=>typeof value!=="string"||!value.trim())||new Set(values).size!==values.length)return;
  seen.add(id);
  sorted.push([id,[...values].sort()]);
 }
 return JSON.stringify(sorted.sort(([a],[b])=>a-b));
}
const digest=(rows:{ean:string;variant:string;brand:string;category:string;title:string;sku:string;qty:number;match?:string}[])=>createHash("sha256").update(JSON.stringify(rows.map(v=>[v.ean,v.variant,v.sku,v.qty,v.match,classify(v,v.brand)]))).digest("hex");

function sameStock(b:{handlingDays?:number;units:number},qty:number){
 return qty===0?b.handlingDays===10&&(b.units===0||b.units===3):b.handlingDays===1&&b.units===qty;
}
const out=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
// eMAG.bg feed 1752 confirmed a four-hour interval in its 23 Dec feed_start report.
const nextWindow=(q:Batch|null)=>Math.max(q?.lastImport||0,Date.parse("2026-12-23T14:24:13Z"))+240*60000;
const cooling=(q:Batch|null)=>Date.now()<nextWindow(q);
const waitMessage=()=>out({error:"Фийд №1752 е в четиричасовия интервал след предходния импорт."},409);
export async function GET(){
 const q=await read<Batch>("listing-queue");
 const attempt=await read<{time:number;ids:string[]}>("listing-attempt");
 return out({partial865263:protected865263(q),partialAfter:partialWindow(q,attempt),holdAfter:holdWindow(q,attempt),next:nextWindow(q),created:q?.created,ids:q?.items.map(b=>b.id),count:q?.items.length||0,until:q?.until||0,attempt});
}
export async function POST(req:Request){
 try{
 const {action,codes,approved,finish,page=0,key,drafts=false,positive=false,receipt}=await req.json();
 const size=200;
 if(typeof positive!=="boolean"||positive&&(drafts||!["preflight","staged"].includes(action)||!Array.isArray(codes)||!codes.length||codes.length>size))
  return out({error:"До 200 потвърдени продукта без смесване с чернови."},422);
 if(!Number.isSafeInteger(page)||page<0||page>10000)return out({error:"Страница"},422);
 if(action==="partial865263"){
  try{
   const next=await hold865263(finish,approved);
   return out({count:0,until:0,next,partialArchived:865263});
  }catch(error){return out({error:error instanceof HoldError?error.message:"Неуспешно архивиране на №865263. Опреснете и проверете партидата."},409)}
 }
 if(action==="hold219"){
  try{
   const next=await hold219(finish,approved);
   return out({count:0,until:0,next,held:219});
  }catch(error){return out({error:error instanceof HoldError?error.message:"Отделянето не е потвърдено. Проверете срока, партидата и архива, после опреснете страницата."},409)}
 }
 if(action==="draftReview"){
  const q=await read<Batch>("listing-queue");
  if(!q?.until||q.created!==finish)return out({error:"Няма съвпадаща партида."},409);
  const x=await inspect(q.items.map(b=>b.ean),q.items,true);
  return out({rows:x.entries.map((e,i)=>({ean:e.ean,id:q.items[i].id,title:q.items[i].phrase,category:q.items[i].category,details:e.details,error:e.error||e.reviewReason}))});
 }
 if(action==="directory"){
  const s=await discover();
  if(!("lookup" in s)||s.lookup!=="verified"||!s.finished||!s.rows.length)return out({error:"Изчакайте пълната проверка в eMAG."},409);
  const key=digest(s.rows),stage=await read<Stage>("listing-stage");
  const parts=stage?.finished===s.finished&&stage.key===key?stage.parts:{};
  const rows=s.rows.map(v=>({ean:v.ean,sku:v.sku,variant:v.variant,title:v.title,brand:v.brand,leaf:v.category.split(" > ").pop(),qty:v.qty,match:v.match,category:classify(v,v.brand),
   pnk:v.pnk,marketTitle:"marketTitle" in v?v.marketTitle:undefined,permission:"permission" in v?v.permission:undefined}));
  const display=Object.fromEntries(Object.entries(parts as Stage["parts"]).map(([k,arr])=>[k,arr.map(({ean,check,label,missing,units,gross,attributes})=>({ean,check,label,missing,units,gross,attributes}))]));
  return out({key,finish:s.finished,parts:display,rows,plan:plan1752(rows,s.finished)});
 }
 if(action==="catalog"||action==="stage"){
  const s=await discover();
  const staging=action==="stage";
  if(staging&&(!("lookup" in s)||s.lookup!=="verified"||!s.finished||s.finished!==finish||key!==digest(s.rows)))return out({error:"Каталогът се промени. Опреснете списъка."},409);
  const newRows=s.rows.filter(x=>x.match==="new");
  const categoryCounts:Record<string,number>={};
  for(const x of newRows){
   const key=classify(x,x.brand)||"missing";
   categoryCounts[key]=(categoryCounts[key]||0)+1;
  }
  const pages=Math.ceil(s.rows.length/size);
  const summary=Array.from({length:pages},(_,i)=>{
   const group=s.rows.slice(i*size,(i+1)*size);
   return {fresh:group.filter(x=>x.match==="new"&&supported(x)).length,
    attach:group.filter(x=>x.match==="attach").length};
  });
  const rows=s.rows.slice(page*size,(page+1)*size);
  const candidates=rows.filter(x=>supported(x)&&(!staging||x.match==="new"));
  const staged:Staged[]=[];
  const info=new Map<string,import("@/lib/emag/Characteristics").Result>();
  const prices=new Map<string,number>();
  const checks=new Map<string,string>();
  const options=new Map<string,string>();
  const units=new Map<string,number>();
  let schemas:import("@/lib/emag/Characteristics").Schemas={};
  if(candidates.length){
   const quotes=new Map<string,number>();
   if("lookup" in s&&s.lookup==="verified"&&s.finished)for(const v of candidates)if(v.match==="new")quotes.set(v.ean,s.finished*1000+21600000);
   const inspection=await inspect(candidates.map(v=>v.ean),undefined,true,false,true,quotes);
   schemas=inspection.schemas;
   for(const e of inspection.entries){
    if(e.details)info.set(e.ean,e.details);
    const row=candidates.find(x=>x.ean===e.ean);
    if(e.b&&hasMarginFloor(e.ean,e.b.variant))prices.set(e.ean,e.b.gross);
    if(e.b)units.set(e.ean,e.b.units);
    if(e.b?.option)options.set(e.ean,e.b.option);
    checks.set(e.ean,e.b?(row&&sameStock(e.b,row.qty)&&e.b.variant===row.variant&&e.b.phrase===row.title&&e.b.sku===row.sku&&classify(row,row.brand)===e.b.category?(e.details?.ready&&!e.reviewReason?"ok":"deferred"):"changed"):e.error||"invalid");
    if(staging&&row)staged.push({ean:row.ean,variant:row.variant,sku:row.sku,category:classify(row,row.brand),units:e.b?.units,gross:e.b?.gross,check:checks.get(row.ean)||"invalid",label:e.b?.option,
     attributes:e.b&&["ok","deferred"].includes(checks.get(row.ean)||"")?e.details?.fields?.filter(f=>f.selected.length>0).map((f):[number,string[]]=>[f.id,f.selected]):undefined,
     missing:checks.get(row.ean)==="deferred"?[...(e.reviewReason?[e.reviewReason]:[]),
       ...(e.details?.fields?.length?e.details.fields.filter(f=>!f.value).map(f=>f.name):["Липсва схема за проверка"])]:undefined});
   }
  }
  if(staging){
    if(!staged.length||staged.length!==candidates.length||!("finished" in s)||!s.finished)return out({error:"Непълна проверка."},409);
    const old=await read<Stage>("listing-stage");
    const parts=old?.key===key&&old?.finished===s.finished?old.parts:{};
    const stage:Stage={key,finished:s.finished,total:s.rows.length,parts:{...parts,[page]:staged}};
    await save("listing-stage",stage);
    return out({staged});
  }
  return out({...s,schemas,page,pages,summary,categoryCounts,remaining:s.rows.length,
    newCount:newRows.length,holdCount:s.rows.filter(x=>x.match==="hold").length,backorders:s.rows.filter(x=>x.qty===0).length,
    attachCount:s.rows.filter(x=>x.match==="attach").length,rows:rows.map(x=>({...x,units:units.get(x.ean),supported:supported(x),emag:classify(x,x.brand),option:options.get(x.ean),check:checks.get(x.ean),emagGross:prices.get(x.ean),details:info.get(x.ean)}))});
 }
 const dry=action==="preflight";
 if(action==="auto"||action==="staged"||dry){
  const prev=await read<Batch>("listing-queue");
  if(!dry&&prev?.until)return out({error:"Има неприключена партида."},409);
  if(!dry&&cooling(prev))return waitMessage();
  const s=await discover();
  if(!("lookup" in s)||s.lookup!=="verified")return out({error:"Няма потвърдена сверка с eMAG."},409);
  if(!Array.isArray(codes)||!codes.length||codes.length>(dry||action==="staged"?240:size)||new Set(codes).size!==codes.length||s.finished!==finish)
    return out({error:"Опреснете каталога и изберете проверена партида."},409);
  const saved=(action==="staged"||dry)?await read<Stage>("listing-stage"):null;
  const pool=(action==="staged"||dry)?s.rows:s.rows.slice(page*size,(page+1)*size);
  if((action==="staged"||dry)&&(!saved||saved.finished!==s.finished||saved.key!==key||digest(s.rows)!==key))return out({error:"Проверете отново списъка."},409);
  const selected=pool.filter(x=>x.match==="new"&&supported(x)&&codes.includes(x.ean));
  if(selected.length!==codes.length)return out({error:"Променени кандидати. Опреснете каталога."},409);
  if(!selected.length)return out({error:"Няма нови продукти в свързаните категории."},409);
  if(!s.finished||Date.now()>=s.finished*1000+21600000)return out({error:"Изтекла сверка с eMAG."},409);
  const quotes=new Map<string,number>();
  for(const v of selected)quotes.set(v.ean,s.finished*1000+21600000);
  // Use the same feed SKU, image and gross transformations as staging.
  // Draft inspection also returns incomplete rows, which must be rejected below.
  const x=await inspect(selected.map(v=>v.ean),undefined,false,false,true,quotes,positive);
  const verified=new Map<string,string>();
  for(const entry of x.entries){
   const fields=entry.details?.fields;
   const signature=attributeKey(fields?.map((f):[number,string[]]=>[f.id,f.selected]));
   if(!entry.b||entry.reviewReason||!entry.details?.ready||!signature||
      !fields?.every(f=>f.value===f.selected.join(" / "))||verified.has(entry.ean))
    return out({error:"Непълни характеристики или необходима ръчна проверка."},409);
   verified.set(entry.ean,signature);
  }
  if(selected.some(v=>!verified.has(v.ean)))return out({error:"Непълна проверка на характеристиките."},409);
  const items=x.items.filter(b=>selected.some(v=>v.ean===b.ean&&sameStock(b,v.qty)&&v.variant===b.variant&&v.title===b.phrase&&v.sku===b.sku&&classify(v,v.brand)===b.category));
  if(items.length!==selected.length)return out({error:"Промяна при повторната проверка. Опреснете каталога."},409);
  if(saved){
   const prior=new Map(Object.values(saved.parts).flat().map(x=>[x.ean,x]));
   if(items.some(b=>{
    const v=prior.get(b.ean);
    return !v||v.variant!==b.variant||v.sku!==b.sku||v.category!==b.category||v.units!==b.units||v.gross!==b.gross||v.label!==b.option||v.check!=="ok"||!!v.missing?.length||attributeKey(v.attributes)!==verified.get(b.ean);
   }))return out({error:"Сменени условия, опции или характеристики. Проверете пак."},409);
  }
  if(saved&&(!x.xml||new TextEncoder().encode(x.xml).length>4000000))return out({error:"Липсва XML или размерът е над 4 MB. Намалете избора."},409);
  if(items.length>size&&(new Set(items.map(b=>b.category)).size!==1||items.some(b=>b.handlingDays!==10||b.units!==3)))
   return out({error:"За над 200 се допускат само потвърдени 3 бр. за 10 дни в една категория."},409);
  if(drafts&&(!saved||items.length>size||items.some(b=>b.units!==0||b.handlingDays!==10)||selected.some(v=>v.qty!==0)))
   return out({error:"Допустими са до 200 проверени чернови с 0 бр. и срок 10 дни."},409);
  let token:string|undefined;
  const quoteUntil=s.finished*1000+21600000;
  if(positive){
   const quoted=items.map(b=>b as typeof b&{positive?:boolean;catalogQuote?:{baseCents:number;until:number}});
   if(!saved||!x.xml||selected.some(v=>v.qty!==0)||quoted.some(b=>{
    const q=b.catalogQuote;
    return !b.positive||b.units!==3||b.handlingDays!==10||!q||!Number.isSafeInteger(q.baseCents)||q.baseCents<=0||
     q.until!==quoteUntil||q.until<=Date.now()||b.gross!==Math.round(q.baseCents*5/4);
   }))return out({error:"Невалидна цена, срок или количество за потвърдената партида."},409);
   for(const field of ["ean","sku","variant","id"] as const){
    const unique=new Set(items.map(b=>b[field]?.trim().toUpperCase()));
    if(unique.size!==items.length||unique.has("")||items.some(b=>!b[field]))return out({error:"Дублиран или липсващ идентификатор."},409);
   }
   // Only the latest successful preview can authorize these exact XML bytes and reviewed attributes.
   const digest=createHash("sha256").update(JSON.stringify([key,finish,codes,x.stamp,items,[...verified],x.xml])).digest("hex");
   const slot="listing-confirmed-preflight";
   if(dry){
    token=randomUUID();
    await save(slot,{token,digest,until:Math.min(quoteUntil,Date.now()+30*60000)});
   }else{
    const proof=await read<{token:string;digest:string;until:number}>(slot);
    if(!proof||!receipt||receipt!==proof.token||proof.digest!==digest||!Number.isSafeInteger(proof.until)||proof.until<=Date.now())
     return out({error:"Изтекла или различна проба. Повторете проверката."},409);
   }
  }
  if(saved&&!drafts&&!positive&&new Set(items.map(b=>b.category)).size>1)
   return out({error:"За различни категории изберете режим за чернови или потвърдени 3 бр. за 10 дни."},409);
  if(dry){
   if(!x.xml)return out({error:"Липсва XML."},409);
   return out({receipt:token,count:items.length,bytes:new TextEncoder().encode(x.xml).length,zero:items.filter(b=>b.units===0).length,
    rows:items.map((b,i)=>[b.ean,b.sku,b.id,b.category,b.phrase,b.option,b.units,b.handlingDays,b.gross,
     x.entries[i].details?.fields?.map(f=>[f.id,f.name,f.value])])});
  }
  const latest=await read<Batch>("listing-queue");
  if(latest?.until||latest?.created!==prev?.created)return out({error:"Променена партида."},409);
  const created=Date.now(),until=positive?Math.min(created+4*3600000,quoteUntil):created+4*3600000;
  if(until<=created)return out({error:"Изтекла сверка с eMAG."},409);
  await save("listing-queue",{lastImport:prev?.lastImport,created,until,stamp:x.stamp,items,reserved:[...x.reserved,...items]});
  return out({count:items.length,until});
 }
 if(action==="retryRejected"){
  const prev=await read<Batch>("listing-queue");
  const file=await read<{time:number;ids:string[]}>("listing-attempt");
  if(protected865263(prev))return out({error:"№865263 е частично приета. Не повтаряйте партидата."},409);
  const conflict=(reason:string)=>out({error:"Спряно повторение · "+reason},409);
  if(!prev?.until||prev.created!==finish||Date.now()<prev.until||!prev.items.length||
     !file||!Number.isSafeInteger(file.time)||file.time<prev.created||file.time>=prev.until||
     file.ids.join()!==prev.items.map(b=>b.id).join())return conflict("Датата или списъкът на изтеглените продукти не съвпадат.");
  if(cooling(prev)||Date.now()<file.time+240*60000)return waitMessage();
  const codesRetry=prev.items.map(b=>b.ean);
  const x=await inspect(codesRetry,prev.items,false,true);
  const problems=x.entries.filter(e=>!e.b).map(e=>e.ean+" "+(e.error||"invalid"));
  if(problems.length)return conflict(problems.join(", "));
  if(x.stamp!==prev.stamp)return conflict("Регистърът е променен.");
  if(!x.xml||x.current?.created!==finish||x.items.length!==prev.items.length)return conflict("Продуктите са променени или липсва XML.");
  const changes=x.items.flatMap((item,i)=>item.gross===prev.items[i].gross?[]:[{sku:item.sku,ean:item.ean,from:prev.items[i].gross,to:item.gross}]);
  if((changes.length||approved?.length)&&JSON.stringify(approved)!==JSON.stringify(changes))return out({changes});
  const latest=await read<Batch>("listing-queue");
  const attempt=await read<{time:number}>("listing-attempt");
  if(latest?.created!==finish||latest?.until!==prev.until||attempt?.time!==file.time)return conflict("Конкурентна промяна на партидата.");
  const created=Date.now(),until=created+240*60000;
  await save("listing-queue",{...prev,items:x.items,reserved:prev.reserved.map(b=>x.items.find(i=>i.id===b.id&&i.ean===b.ean)??b),created,until});
  return out({count:prev.items.length,until,created,ids:file.ids});
 }
 if(action==="finish"){
  const prev=await read<Batch>("listing-queue"),file=await read<{time:number;ids:string[]}>("listing-attempt");
  if(protected865263(prev))return out({error:"№865263 трябва да се архивира като частична."},409);
  if(!prev?.until||!file||prev.created!==finish||file.time<prev.created||file.ids.join()!==prev.items.map(b=>b.id).join())return out({error:"Няма потвърдено изтегляне на тази партида."},409);
  const done={...prev,until:0,lastImport:file.time};await save("listing-queue",done);return out({count:0,until:0,next:nextWindow(done)});
 }
 if(!["preview","queue"].includes(action)||!Array.isArray(codes)||codes.some(e=>typeof e!=="string"))return out({error:"EAN"},422);
 const x=await inspect(codes);
 if(action==="preview")return out({entries:x.entries});
 if(x.items.some(b=>b.handlingDays!==1))return out({error:"Използвайте проверените по EAN чернови от каталога за поръчки при изчерпване."},409);
 if(!x.xml||x.items.length!==codes.length||JSON.stringify(approved)!==JSON.stringify(x.items))return out({error:"Промяна в Shopify. Проверете отново."},409);
 if(x.current?.until)return out({error:"Предишната партида не е приключена."},409);
 if(cooling(x.current))return waitMessage();
 const created=Date.now(),until=created+4*3600000;
 const q:Batch={lastImport:x.current?.lastImport,created,until,stamp:x.stamp,items:x.items,reserved:[...x.reserved,...x.items]};
 await save("listing-queue",q);
 return out({count:q.items.length,until});
 }catch{return out({error:"Проверете EAN, повторенията и достъпа до Shopify."},422)}
}
