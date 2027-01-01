import {reviewedSnapshot} from "./ReviewedSnapshot";
import {attributes,type Schemas} from "./Characteristics";
import {dispatch,read,save} from "@/lib/emag/LiveService";
import {classify,categoryLabels} from "./Categories";
import {draftTerms,feedPart,feedVariant,mirrorSpec,listings,descriptionFor,variantLabel,listingId,reviewed,type Item,type Approval} from "@/lib/emag/ListingRules";
import {valid,cents,type Offer} from "@/lib/emag/LiveRules";
export type Batch={lastImport?:number;created:number;until:number;stamp:string;items:Approval[];reserved:Approval[]};
const added=[["3501","3560234516465","151509b"],["3500","3560234489370","138954B"],["3499","3560238941072","r0000388323"],["3498","3560239416302","S7910518"],["3497","3560238663332","160455A"],["3496","3560232624650","34014"],["3495","3560233568748","3560233568748"],["3494","3560232953378","18310677337"],["3493","3560232859212","244527"],["3492","3560232576690","189705"],["3491","3560238703212","161007"],["3490","3560234485969","JJ-146501-6875"],["3489","3560239470663","35319"],["3488","3560231039844","3560231039844"],["3487","3560231100537","210368-jja"],["3486","3560238336410","163962l"],["3485","3560238333129","ZENT-ATM-LU-1"],["3484","3560232695278","39488"],["3483","3560232708084","174973b"],["3482","3560231551544","110341a"]];
// Offer-light can contain newer verified eMAG IDs than the initial product registry.
// Either source excludes an EAN or SKU from new listings, even across a cached discovery.
async function scopedOffers(){
 const scope=await read<{snapshot?:Offer[]}>("scope");
 return scope?.snapshot||[];
}
type CatalogQuote={baseCents:number;until:number};
type QuotedApproval=Approval&{positive?:boolean;catalogQuote?:CatalogQuote};
// Quote only sellable, verified new cards. Never infer absence of sellers from a blank rank.
// Keep the original Shopify amount pinned through the XML fetch. Never compound the markup.
export function newOfferPrice(v:Item,verifiedNewUntil:number|undefined,prior?:QuotedApproval){
 const until=prior?.catalogQuote?.until??verifiedNewUntil;
 if(!until)return;
 const terms=draftTerms(v);
 if(!terms.units&&!prior?.catalogQuote)return;
 if(!Number.isSafeInteger(until)||Date.now()>=until||!terms.units)throw Error("commercial");
 const baseCents=cents(v.gross);
 if(baseCents<=0||prior?.catalogQuote&&prior.catalogQuote.baseCents!==baseCents)throw Error("commercial");
 v.gross=(Math.round(baseCents*5/4)/100).toFixed(2);
 return {baseCents,until};
}
export async function inspect(codes:string[],pending?:Approval[],reportOnly=false,refreshPrice=false,draftOnly=false,newCards?:Map<string,number>,positive=false,recheck?:Approval[]){
 if(!codes.length||codes.some(e=>!valid(e))||new Set(codes).size!==codes.length)throw Error("EAN");
 const registry=await read<{uploadedAt:string;offers:Offer[]}>("offer-registry");
 const base=process.env.HUB_WORKER_URL?.replace(/\/$/,""),token=process.env.HUB_WORKER_TOKEN;
 if(!registry?.offers.length||!base||!token)throw Error("configuration");
 const schemas=pending&&!reportOnly?{}:await requirements(base,token);
 const legacy=!!pending?.some(b=>!b.version);
 const rawPrices=new Map<string,number>();
 const data:{rows:Item[]}={rows:[]};
 for(let i=0;i<codes.length;i+=40){
 const group=codes.slice(i,i+40);
 const r=await fetch(base+"/emag/live-bg",{method:"POST",cache:"no-store",headers:{authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({details:true,variantDetails:!legacy,eans:group}),signal:AbortSignal.timeout(45000)});
 if(!r.ok)throw Error("worker");
 const part=await r.json() as {rows:Item[];since:number;count:number};
 if(!part.since||Math.abs(Date.now()-1000*part.since)>60000||part.count!==group.length)throw Error("read");
 for(const row of part.rows)rawPrices.set(row.ean,cents(row.gross));
 data.rows.push(...part.rows.map(v=>draftOnly||pending?.some(b=>b.version===2&&b.ean===v.ean)?feedVariant(v):v));
 }
 await dispatch(data.rows);
 const current=await read<Batch>("listing-queue");
 const reserved=current?.reserved||reviewed;
 const prior=reserved.filter(x=>!(pending??recheck)?.some(b=>b.ean===x.ean&&b.variant===x.variant&&b.id===x.id));
 const known=[...registry.offers,...await scopedOffers(),...added.map(([offerId,ean,sku])=>({offerId,ean,sku,pnk:"",status:"1"})),...prior.map(b=>({offerId:b.id,ean:b.ean,sku:b.sku,pnk:"",status:"1"}))];
 const entries=codes.map(ean=>{
  try{
   const matches=data.rows.filter(x=>x.ean===ean);
   if(matches.length!==1)throw Error("identity");
   const v=matches[0];
   if(!v.sku?.trim())throw Error("sku");
   if(!v.vendor?.trim())throw Error("category");
   const category=legacy?pending?.find(b=>b.ean===ean)?.category:classify(v,v.vendor);
   if(!category||!categoryLabels[category])throw Error("category");
   const dryer=category==="1658",mirror=category==="3493",pillow=category==="1566";
   const option=variantLabel(v);
   const desc=descriptionFor(v).replace(/<[^>]*>/g," ").replace(/&nbsp;|\u00a0/g," ");
   let capacity="",reviewReason="";
   try{
   if(dryer){
    const meters=v.title.match(/\b(\d{1,3})\s+[mм](?=,|$|\s)/i)?.[1];
    if(!meters||!desc.includes(meters+" м"))throw Error("capacity");
    capacity=meters+" м";
   }else if(mirror&&mirrorSpec(v)){
    capacity=mirrorSpec(v)!.to+" см";
   }else if(!mirror&&!pillow){
    if(!desc.trim())throw Error("content");
    if(/асорти|различни видове|микс|различни цветове/i.test(v.title))throw Error("assortment");
    capacity=categoryLabels[category];
   }else{
    const size=(v.title+" "+option).match(/\b(\d{1,3})(?:\s*[xх×]\s*(\d{1,3}))?\s*(?:cm|см)(?=,|$|\s)/i);
    if(!size||!size[2]&&(!mirror||!(/диаметър/i.test(desc)||v.options?.some(o=>o.name==="Размер"&&o.value===size[0].trim())))||/козметичн|увеличителн|^калъфка|пълнеж за възглавница/i.test(v.title))throw Error("dimensions");
    const numbers:string[]=desc.match(/\d+(?:[.,]\d+)?/g)||[];
    const values=size.slice(1).filter(Boolean);
    const explicitSize=(v.options||[]).some(o=>["Модел","Размер"].includes(o.name)&&o.value.includes(size[0].trim()));
    if(!explicitSize&&values.some(n=>!numbers.includes(n))||["215582","215524","213854"].includes(v.sku))throw Error("dimensions");
    capacity=values.join(" × ")+" см";
   }
   }catch(error){
    const reason=error instanceof Error?error.message:"";
    // These are descriptive checks only. Preserve the actual title and option in XML.
    if(!(draftOnly||pending?.some(item=>item.ean===ean&&"reviewReason" in item&&item.reviewReason===reason))||!["dimensions","assortment","capacity"].includes(reason)||["215582","215524","213854"].includes(v.sku)||/козметичн|увеличителн|^калъфка|пълнеж за възглавница/i.test(v.title))throw error;
    reviewReason=reason;
   }
   if(!legacy&&(v.sku.length>25||/[\s,;]/.test(v.sku)))throw Error("part");
   const original=pending?.find(x=>x.ean===ean);
   const quote=newOfferPrice(v,newCards?.get(v.ean),original);
   const migrate=refreshPrice&&pending?.length===1&&original?.id==="813117963"&&original.ean==="3560231005085"&&original.variant==="52383113117963"&&original.handlingDays===12&&original.units===0&&v.qty!==null&&v.qty<=0;
   const b:Approval=(original&&refreshPrice?{...original,gross:cents(v.gross),...(migrate?draftTerms(v):{})}:original)??{version:2,option,id:listingId(v.variant),variant:v.variant,category,sku:v.sku,ean,brand:v.vendor,phrase:v.title,gross:cents(v.gross),...draftTerms(v)};
   if(positive||(original as QuotedApproval|undefined)?.positive){
    if(!quote||quote.baseCents!==rawPrices.get(ean)||b.gross!==Math.round(quote.baseCents*5/4)||
       b.units!==3||b.handlingDays!==10||!Number.isSafeInteger(v.qty)||Number(v.qty)>0||v.inventoryPolicy!=="CONTINUE"||
       !Number.isSafeInteger(v.dispatchUntil)||Number(v.dispatchUntil)<=Date.now())throw Error("commercial");
    Object.assign(b,{positive:true});
   }
   if(quote)Object.assign(b,{catalogQuote:quote});
   if(reviewReason&&!original)Object.assign(b,{reviewReason});
   if(b.category!==category||b.phrase!==v.title)throw Error("product");
   const details=attributes(category,v,descriptionFor(v),schemas);
   try{listings(known,data.rows,[b])}catch(e){return {ean,details,error:e instanceof Error?e.message:"invalid"}}
   if(!pending&&details.source==="Без достъп")return {ean,details,error:"access"};
   if(!pending&&!draftOnly&&!details.ready)return {ean,details,error:details.source==="Липсва схема"?"schema":"attributes"};
   return {ean,b,capacity,details,reviewReason};
  }catch(e){return {ean,error:e instanceof Error?e.message:"invalid"}}
 });
 const items=entries.flatMap(x=>x.b?[x.b]:[]);
 const xml=items.length&&!reportOnly?listings(known,data.rows,items):"";
 return {entries,items,xml,schemas,stamp:registry.uploadedAt,reserved,current}
}

type Candidate={ean:string;title:string;variant:string;sku:string;brand:string;category:string;qty:number;match?:"owned"|"attach"|"hold"|"new";pnk?:string};
type Scan={checked?:number;toCheck?:number;phase:string;scanned:number;finished?:number;issues?:Record<string,number>;lookup?:string;rows?:Candidate[]};
export async function discover(recheck?:Approval[]){
 const base=process.env.HUB_WORKER_URL?.replace(/\/$/,""),token=process.env.HUB_WORKER_TOKEN;
 if(!base||!token)throw Error("config");
 const resp=await fetch(base+"/emag/catalog-bg",{method:"POST",cache:"no-store",headers:{authorization:"Bearer "+token},signal:AbortSignal.timeout(12000)});
 if(!resp.ok)throw Error("catalog");
 const s=await resp.json() as Scan;
 if(s.phase!=="done")return {phase:s.phase,scanned:s.scanned,checked:s.checked,toCheck:s.toCheck,rows:[] as Candidate[]};
 if(!s.rows||!s.finished||Math.abs(Date.now()-s.finished*1000)>21660000)throw Error("expired");
 const registry=await read<{offers:Offer[]}>("offer-registry"),q=await read<Batch>("listing-queue");
 if(!registry?.offers.length)throw Error("registry");
 const blocked=(q?.reserved||reviewed).filter(x=>!recheck?.some(b=>b.ean===x.ean&&b.variant===x.variant&&b.id===x.id&&b.sku===x.sku));
 if(recheck)for(const b of recheck){
  const matches=s.rows.filter(x=>x.ean===b.ean||x.variant===b.variant||x.sku?.trim().toUpperCase()===b.sku.toUpperCase()||"8"+x.variant.slice(-8)===b.id);
  const row=matches[0];
  if(matches.length!==1||row.match!=="new"||row.pnk||row.ean!==b.ean||row.variant!==b.variant||row.sku!==b.sku)throw Error("identity");
 }
 const known=new Set([...registry.offers.map(x=>x.ean),...(await scopedOffers()).map(x=>x.ean),...added.map(x=>x[1]),...blocked.map(x=>x.ean)]);
 // Exact EAN results confirmed in eMAG.bg on 2026-12-30. Do not recreate on a transient lookup miss.
 const existing=new Set(["3560233841230","3560232864193","3560237549996","3560237583273","3560239402312","3560231051976","3560232708466","3560232782428","3560233808875","3560234489660","3560238658659","3560239460695","3560239460770","3560232601927","3560237546131","3560231557874","3560233526007","3560234469334","3560238322093","3560231042615","3560231558598","3560233568908","3560232679438","3560232690754","3560233822956","3560237550015","3560237556192","3560238509692","8430852192813","3560237550046","3560238478462","3560239371724","8430852831798","8430852831835","3560232847745","3560238960615","3560239439202","3560234519602","3560237555010","3560238986127","8430852135742","8430852831781","3560234537422","3560238609347","8430852831828","3560238542477","3560231533496","3560233017307","3560233506917","3560233534293","3560233545282","8430852831842","3560231150495","3560231152949","3560231624446","3560232639210","3560232683954","3560232700323","3560232747076","3560233592774","3560234474741","3560235597425","3560238663639","3560238918111","3560239696780","8430852910615","3560231013608","3560231157258","3560231625788","3560231637255","3560232676871","3560232684074","3560232746819","3560232854279","3560232995132","3560233830197","3560237585123","3560237586762","3560238341681","3560238542842","3560238609163","3560238611265","3560238663622","3560238974759","3560238983942","3560231014339","3560231056216","3560231145231","3560232573392","3560232699214","3560232847301","3560232856075","3560232998690","3560233006950","3560234473881","3560237550336","3560238324554","3560238610060","3560238611524","3560231013530","3560231046781","3560231098858","3560231105891","3560231625047","3560232618215","3560232690099","3560232704543","3560232709395","3560237546476","3560238652435","3560238672020","3560239679103","3560239720386","3560239720393","8430852831811","8435476257948","3560231013585","3560231022853","3560231132002","3560231651275","3560231660567","3560232690136","3560232761935","3560232825965","3560232997334","3560233524362","3560233530554","3560233559715","3560233830234","3560238610961","3560238983690","4006160638752","5025155028100","8430852798817"]);
 const finished=s.finished;
 const rows=s.rows.map(x=>reviewedSnapshot({...x,sku:feedPart(x)},finished)).map(x=>x.match==="new"&&existing.has(x.ean)?{...x,match:"hold" as const}:x).filter(x=>valid(x.ean)&&!known.has(x.ean)&&x.match!=="owned").sort((a,b)=>b.qty-a.qty||a.ean.localeCompare(b.ean));
 // Hold both sides of any collision, so one bad pair cannot abort the full draft XML.
 const keys=(x:Candidate)=>[x.sku?.trim().toUpperCase()?"sku:"+x.sku.trim().toUpperCase():"",/^\d{9,19}$/.test(x.variant)?"id:"+listingId(x.variant):""].filter(Boolean);
 const seen=new Set<string>(),repeated=new Set<string>();
 for(const x of rows)for(const k of keys(x)){if(seen.has(k))repeated.add(k);seen.add(k)}
 for(const x of rows)if(x.match==="new"&&keys(x).some(k=>repeated.has(k)))x.match="hold";
 // Keep eligible new articles together. Ties preserve local stock and EAN order.
 const priority=(v:Candidate)=>v.match==="new"?(supported(v)?0:1):v.match==="attach"?2:3;
 rows.sort((a,b)=>priority(a)-priority(b));
 return {...s,rows,total:s.rows.length,excluded:s.rows.length-rows.length};
}
export function supported(x:Candidate){return !!classify(x,x.brand)}


async function requirements(base:string,token:string):Promise<Schemas>{
 try{
  const r=await fetch(base+"/emag/categories-bg",{method:"POST",cache:"no-store",headers:{authorization:"Bearer "+token},signal:AbortSignal.timeout(6000)});
  if(r.ok)return await r.json() as Schemas;
 }catch{}
 return {};
}

