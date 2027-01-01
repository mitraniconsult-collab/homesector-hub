import {createHash,randomUUID} from "node:crypto";
import {lockedSeven,HoldError} from "@/lib/emag/Hold219";
import {read,save} from "@/lib/emag/LiveService";
import {discover,inspect,supported} from "@/lib/emag/Batch";
import {classify} from "@/lib/emag/Categories";
export const maxDuration=120;
const reply=(data:object,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const stop=(error:string)=>reply({error},409);
const slot="review-seven-865263";
type Proof={id:string;key:string;start:number;expires:number;receipt?:string;digest?:string};
function attributeKey(fields:[number,string[]][]|undefined){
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

export async function POST(req:Request){
 try{
  const {action,id,lines,confirmed,receipt,approve}=await req.json();
  if(!["begin","check","queue"].includes(action))return stop("Невалидна операция.");
  const {seven,key,archivedAt,stamp,commit}=await lockedSeven();
  if(action==="begin"){
   const start=Date.now(),proof={id:randomUUID(),key,start,expires:start+1800000};
   await save(slot,proof);
   return reply({id:proof.id,expires:proof.expires});
  }
  const proof=await read<Proof>(slot);
  if(!proof||proof.key!==key||!id||id!==proof.id||proof.start<archivedAt||proof.expires!==proof.start+1800000||
    !Number.isSafeInteger(proof.start)||proof.start>Date.now()||Date.now()>=proof.expires)return stop("Започнете нова проверка за 30 минути.");
  if(confirmed!==true||typeof lines!=="string"||lines.length>1000)return stop("Потвърдете всички 21 проверки.");
  const input=lines.trim().split(/\r?\n/).map(x=>x.trim().split(/\s+/));
  if(input.length!==7||seven.some(b=>!input.some(x=>x.length===3&&x[0]===b.ean&&x[1]===b.sku&&x[2]===b.id)))
   return stop("Не съвпадат седемте тройки EAN, SKU и ID.");
  const scan=await discover(seven);
  if(!("lookup" in scan)||scan.lookup!=="verified"||!scan.finished||!Number.isSafeInteger(scan.finished)||
     scan.toCheck!==scan.checked||!scan.checked||scan.finished*1000<=archivedAt||scan.finished*1000>Date.now()||
     scan.finished*1000+21600000<=Date.now())return stop("Изчакайте пълна сверка с eMAG след архивирането и на възраст под 6 часа.");
  const expires=scan.finished*1000+21600000;
  const rows=seven.map(b=>scan.rows.find(x=>x.ean===b.ean));
  if(rows.some((x,i)=>!x||!supported(x)||x.match!=="new"||x.pnk||x.qty!==0||x.sku!==seven[i].sku||
     x.variant!==seven[i].variant||classify(x,x.brand)!==seven[i].category))return stop("Няма седем еднозначно нови варианта.");
  const codes=seven.map(b=>b.ean);
  const x=await inspect(codes,undefined,false,false,true,new Map(codes.map(e=>[e,expires])),true,seven);
  if(!x.xml||x.stamp!==stamp||x.items.length!==7||x.entries.length!==7||Buffer.byteLength(x.xml)>4000000||
    x.current?.until!==0)return stop("Променени оферти, снимки, цени или количества. Не е създадена партида.");
  const preview=[];
  for(const [i,b] of x.items.entries()){
   const row=rows[i],old=seven[i],entry=x.entries[i],fields=entry.details?.fields;
   const quote=(b as typeof b&{catalogQuote?:{until:number;baseCents:number};positive?:boolean});
   if(!row||!entry.b||entry.reviewReason||!entry.details?.ready||!fields?.every(f=>f.value===f.selected.join(" / "))||
      !attributeKey(fields.map(f=>[f.id,f.selected]))||b.id!==old.id||b.ean!==old.ean||b.variant!==old.variant||
      b.sku!==old.sku||b.brand!==old.brand||b.phrase!==row.title||b.category!==old.category||b.option!==old.option||
      !quote.positive||b.units!==3||b.handlingDays!==10||quote.catalogQuote?.until!==expires||
      b.gross!==Math.round(quote.catalogQuote.baseCents*5/4))return stop("Разлика спрямо архива или непълни данни.");
   preview.push({id:b.id,ean:b.ean,sku:b.sku,title:b.phrase,option:b.option,category:b.category,gross:b.gross,fields});
  }
  const digest=createHash("sha256").update(JSON.stringify([proof.id,key,input,scan.finished,x.items,x.xml,preview])).digest("hex");
  const latest=await read<Proof>(slot);
  if(!latest||JSON.stringify(latest)!==JSON.stringify(proof)||Date.now()>=Math.min(proof.expires,expires))
   return stop("Сверката е променена или изтекла.");
  if(action==="check"){
   const token=randomUUID();
   await save(slot,{...proof,receipt:token,digest});
   return reply({preview,receipt:token});
  }
  if(!receipt||receipt!==proof.receipt||digest!==proof.digest||approve!=="865263-7-3-10")
   return stop("Повторете пробата и потвърдете изрично.");
  const result=await commit(x.items,expires,digest,proof.expires);
  return reply({queued:7,...result});
 }catch(e){return stop(e instanceof HoldError?e.message:"Неуспешна проверка на архива, уникалността или данните. Опреснете преди нов опит.")}
}
