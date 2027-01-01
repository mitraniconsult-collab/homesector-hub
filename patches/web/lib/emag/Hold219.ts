import {createHash} from "node:crypto";
import {get,head,put,BlobPreconditionFailedError,BlobAccessError,BlobServiceRateLimited,BlobServiceNotAvailable,BlobFileTooLargeError,BlobError} from "@vercel/blob";
import type {Batch} from "./Batch";

type Attempt={time:number;ids:string[]};
const start=Date.parse("2027-01-01T14:21:06+02:00");
const downloaded=Date.parse("2027-01-01T14:25:26+02:00");
const interval=240*60000;
const idDigest="91292c1adeacc2826339364614cc864964c9400fbede52f23e5c82b0611ee900";
const sameSecond=(value:number,expected:number)=>Number.isSafeInteger(value)&&value>=expected&&value<expected+1000;

// UI timestamps omit milliseconds. The server uses the full persisted values.
export function holdWindow(q:Batch|null,a:Attempt|null){
 if(!q||!a||!sameSecond(q.created,start)||q.until!==q.created+interval||
    !sameSecond(a.time,downloaded)||!Array.isArray(q.items)||!Array.isArray(q.reserved)||
    !Array.isArray(a.ids)||a.ids.length!==219||q.items.length!==219)return null;
 if(q.items.some((x,i)=>x.id!==a.ids[i]||x.category!=="1569"||x.units!==3||x.handlingDays!==10||
    x.brand.toLowerCase()!=="atmosphera"||!x.ean||!x.sku||!x.variant||x.id!=="8"+x.variant.slice(-8)))return null;
 if(new Set(q.items.map(x=>x.ean)).size!==219||
    createHash("sha256").update(JSON.stringify([...a.ids].sort())).digest("hex")!==idDigest)return null;
 const reserved=new Map(q.reserved.map(x=>[x.id,x]));
 if(q.items.some(x=>{
  const r=reserved.get(x.id);
  return !r||r.ean!==x.ean||r.sku!==x.sku||r.variant!==x.variant;
 }))return null;
 return Math.max(q.until,a.time+interval,(q.lastImport||0)+interval);
}


// Only the confirmed URL validation may follow the original XML request.
const partialStart=Date.parse("2027-01-01T21:59:41+02:00");
const partialFetch=Date.parse("2027-01-01T22:03:17+02:00");
const validationFetch=Date.parse("2027-01-01T23:27:59+02:00");
const partialReport={
 status:"partial",importId:865263,report:"upload/items_file_01-01-2027-23-19-10.xlsx",
 draftIds:["813969931","813937163","813904395"],
 rejectedIds:["804361483","828002059","839389451","826838283","817082891","817017355","817050123"],
 rejectionCode:"100118",importStartedAt:Date.parse("2027-01-01T22:03:12+02:00"),generatedAt:partialFetch
} as const;
const partialIds=new Set<string>([...partialReport.draftIds,...partialReport.rejectedIds]);
export function protected865263(q:Batch|null){
 return !!q?.until&&(sameSecond(q.created,partialStart)||q.items.some(x=>partialIds.has(x.id)));
}
export function partialWindow(q:Batch|null,a:Attempt|null){
 if(!q||!a||!sameSecond(q.created,partialStart)||q.until!==q.created+interval||
    (!sameSecond(a.time,partialFetch)&&!sameSecond(a.time,validationFetch))||!Array.isArray(a.ids)||a.ids.length!==10||
    !Array.isArray(q.items)||q.items.length!==10||!Array.isArray(q.reserved)||
    (q.lastImport!==undefined&&q.lastImport!==null&&!Number.isSafeInteger(q.lastImport)))return null;
 if(q.items.some((x,i)=>x.id!==a.ids[i]||!partialIds.has(x.id)||!x.ean||!x.sku||
    !x.variant||x.id!=="8"+x.variant.slice(-8)))return null;
 for(const key of ["id","variant","sku","ean"] as const){
  if(new Set(q.items.map(x=>x[key])).size!==10)return null;
 }
 for(const x of q.items){
  const rs=q.reserved.filter(r=>r.id===x.id||r.ean===x.ean||r.variant===x.variant||r.sku.toUpperCase()===x.sku.toUpperCase());
  if(rs.length!==1||rs[0].id!==x.id||rs[0].ean!==x.ean||rs[0].variant!==x.variant||rs[0].sku!==x.sku)return null;
 }
 return Math.max(q.until,a.time+interval,(q.lastImport||0)+interval);
}

const root="feeds/emag-bg/";
const queue=root+"listing-queue.json";
const attempt=root+"listing-attempt.json";
const archive=root+"archive/1752/2027-01-01T142526-219.json";
const opts={access:"private",addRandomSuffix:false,contentType:"application/json",cacheControlMaxAge:60} as const;
const stages={
 confirmation:"липсва потвърждение",
 queueRead:"четене на партидата",
 attemptRead:"четене на последния опит",
 stale:"партидата е сменена",
 identity:"номерът, съдържанието или резервациите на партидата не съвпадат",
 early:"не са изминали 240 минути",
 archiveRead:"проверка за съществуващ архив",
 archiveWrite:"създаване на архив",
 archiveConflict:"съществуващият архив не съвпада",
 archiveVerify:"повторно четене на архива",
 archiveMismatch:"съдържанието след запис не съвпада",
 attemptVerify:"повторно четене на последния опит",
 attemptChanged:"последният опит се е променил",
 queueHead:"проверка на версията в Blob API",
 queueVersion:"липсва валидна версия от Blob API",
 queuePath:"различен път в Blob API",
 queueChanged:"версията на партидата се промени",
 queueContent:"съдържанието на партидата се промени",
 queueSize:"размерът на прочетената партида не съвпада",
 queueWrite:"условен запис на партидата"
} as const;
type Stage=keyof typeof stages;
export class HoldError extends Error{
 constructor(stage:Stage,reason=""){
  super("Отделянето не е потвърдено при етап „"+stages[stage]+"“ ("+stage+"). "+reason+"Опреснете страницата и сверете партидата.");
 }
}
async function step<T>(stage:Stage,run:()=>Promise<T>){
 try{return await run()}catch(error){
  if(error instanceof HoldError)throw error;
  const reason=error instanceof BlobPreconditionFailedError?"Условието за версия не е изпълнено (412). ":
   error instanceof BlobAccessError?"Отказан достъп. ":
   error instanceof BlobServiceRateLimited?"Временно ограничение на броя заявки. ":
   error instanceof BlobServiceNotAvailable?"Услугата не е достъпна. ":
   error instanceof BlobFileTooLargeError?"Надвишен размер. ":
   error instanceof BlobError?"Отказ от Blob API. ":"";
  throw new HoldError(stage,reason);
 }
}
async function snapshot<T>(path:string,stage:Stage){
 return step(stage,async()=>{
  const b=await get(path,{access:"private",useCache:false});
  if(b?.statusCode!==200)throw new HoldError(stage,"Записът не е достъпен. ");
  if(!b.blob.etag)throw new HoldError(stage,"Липсва идентификатор на версията (ETag). ");
  const raw=await new Response(b.stream).text();
  return {value:JSON.parse(raw) as T,etag:b.blob.etag,raw};
 });
}

// Blob API ETags are opaque. Compare API to API and HTTP to HTTP only.
async function queueMeta(){
 const m=await step("queueHead",()=>head(queue));
 if(m.pathname!==queue)throw new HoldError("queuePath");
 if(typeof m.etag!=="string"||!/^([!#-~]+|"[!#-~]+")$/.test(m.etag)||m.etag==="*")
  throw new HoldError("queueVersion");
 return m;
}

// Archive first. Only the conditional queue write completes the transition.
export async function hold219(created:unknown,confirmation:unknown){
 if(confirmation!=="1752-HOLD-219-20270101")throw new HoldError("confirmation");
 return archiveHold(created,false);
}
export async function hold865263(created:unknown,confirmation:unknown){
 if(confirmation!=="1752-PARTIAL-865263-3-7")throw new HoldError("confirmation");
 return archiveHold(created,true);
}
async function archiveHold(created:unknown,partial:boolean){
 const destination=partial?root+"archive/1752/partial-865263.json":archive;
 const initial=await queueMeta();
 const [q,a]=await Promise.all([snapshot<Batch>(queue,"queueRead"),snapshot<Attempt>(attempt,"attemptRead")]);
 const ready=partial?partialWindow(q.value,a.value):holdWindow(q.value,a.value);
 if(created!==q.value.created)throw new HoldError("stale");
 if(!ready)throw new HoldError("identity");
 if(Date.now()<ready)throw new HoldError("early");
 const report=partial&&sameSecond(a.value.time,validationFetch)
  ?{...partialReport,urlValidatedAt:a.value.time}:partialReport;
 const payload=JSON.stringify({feed:1752,...(partial?report:{status:"unconfirmed"}),queue:q.value,attempt:a.value});
 const old=await step("archiveRead",()=>get(destination,{access:"private",useCache:false}));
 if(!old)await step("archiveWrite",()=>put(destination,payload,{...opts,allowOverwrite:false}));
 else if(old.statusCode!==200||await step("archiveRead",()=>new Response(old.stream).text())!==payload)throw new HoldError("archiveConflict");
 const saved=await snapshot<unknown>(destination,"archiveVerify");
 if(JSON.stringify(saved.value)!==payload)throw new HoldError("archiveMismatch");
 if((await snapshot<Attempt>(attempt,"attemptVerify")).etag!==a.etag)throw new HoldError("attemptChanged");
 const current=await snapshot<Batch>(queue,"queueRead");
 const meta=await queueMeta();
 if(initial.etag!==meta.etag||initial.size!==meta.size||
    initial.uploadedAt.getTime()!==meta.uploadedAt.getTime())throw new HoldError("queueChanged");
 if(current.etag!==q.etag||current.raw!==q.raw)throw new HoldError("queueContent");
 if(Buffer.byteLength(q.raw,"utf8")!==meta.size)throw new HoldError("queueSize");
 if(partial){
  const latest=await snapshot<Attempt>(attempt,"attemptVerify");
  if(latest.etag!==a.etag||latest.raw!==a.raw)throw new HoldError("attemptChanged");
 }
 const held=partial
  ?{...q.value,items:[],until:0,partial865263:{...report,at:Date.now(),archive:destination,attemptAt:a.value.time}}
  :{...q.value,items:[],until:0,hold219:{status:"unconfirmed",at:Date.now(),archive,attemptAt:a.value.time}};
 await step("queueWrite",()=>put(queue,JSON.stringify(held),{...opts,allowOverwrite:true,ifMatch:meta.etag}));
 return ready;
}

type Archived865263=typeof partialReport&{queue:Batch;attempt:Attempt;feed:number;urlValidatedAt?:number};
type Held865263=Batch&{partial865263?:typeof partialReport&{at:number;attemptAt:number;archive:string}};
const partialArchive=root+"archive/1752/partial-865263.json";
export async function lockedSeven(){
 const initial=await queueMeta();
 const [q,a,stored]=await Promise.all([snapshot<Held865263>(queue,"queueRead"),snapshot<Attempt>(attempt,"attemptRead"),snapshot<Archived865263>(partialArchive,"archiveRead")]);
 const old=stored.value,marker=q.value.partial865263;
 const boundary=partialWindow(old.queue,old.attempt);
 const report=sameSecond(old.attempt.time,validationFetch)?{...partialReport,urlValidatedAt:old.attempt.time}:partialReport;
 const expected={feed:1752,...report,queue:old.queue,attempt:old.attempt};
 if(!boundary||!marker||!Number.isSafeInteger(marker.at)||marker.at<boundary||marker.at>Date.now()||
    JSON.stringify(expected)!==stored.raw||JSON.stringify(old.attempt)!==a.raw)throw new HoldError("archiveConflict");
 const expectedQueue={...old.queue,items:[],until:0,partial865263:{...report,at:marker.at,archive:partialArchive,attemptAt:old.attempt.time}};
 if(JSON.stringify(expectedQueue)!==q.raw)throw new HoldError("queueContent");
 const seven=partialReport.rejectedIds.map(id=>old.queue.items.find(x=>x.id===id)!);
 if(seven.some(x=>x.units!==3||x.handlingDays!==10||x.version!==2||x.pnk))throw new HoldError("identity");
 const key=createHash("sha256").update(JSON.stringify([q.raw,initial.etag,a.raw,stored.raw])).digest("hex");
 async function commit(items:Batch["items"],expires:number,proof:string,reviewUntil:number){
  const [fresh,latest,archiveCheck]=await Promise.all([snapshot<Batch>(queue,"queueRead"),snapshot<Attempt>(attempt,"attemptVerify"),snapshot<Archived865263>(partialArchive,"archiveVerify")]);
  const meta=await queueMeta();
  if(meta.etag!==initial.etag||meta.size!==initial.size||meta.uploadedAt.getTime()!==initial.uploadedAt.getTime()||
    meta.size!==Buffer.byteLength(q.raw,"utf8")||fresh.raw!==q.raw||fresh.etag!==q.etag||latest.raw!==a.raw||latest.etag!==a.etag||
    archiveCheck.raw!==stored.raw||archiveCheck.etag!==stored.etag)throw new HoldError("queueChanged");
  if(items.length!==7||items.some((x,i)=>x.id!==seven[i].id||x.variant!==seven[i].variant||x.ean!==seven[i].ean||
    x.sku!==seven[i].sku||x.units!==3||x.handlingDays!==10||x.pnk))throw new HoldError("identity");
  const created=Date.now(),until=Math.min(expires,reviewUntil,created+interval);
  if(!Number.isSafeInteger(reviewUntil)||created>=reviewUntil||!Number.isSafeInteger(until)||until<=created)throw new HoldError("stale");
  const next={...q.value,created,until,items,retryOf865263:{proof,archive:partialArchive}};
  await step("queueWrite",()=>put(queue,JSON.stringify(next),{...opts,allowOverwrite:true,ifMatch:meta.etag}));
  return {created,until};
 }
 return {seven,key,archivedAt:marker.at,stamp:q.value.stamp,commit};
}
