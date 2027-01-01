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
 const initial=await queueMeta();
 const [q,a]=await Promise.all([snapshot<Batch>(queue,"queueRead"),snapshot<Attempt>(attempt,"attemptRead")]);
 const ready=holdWindow(q.value,a.value);
 if(created!==q.value.created)throw new HoldError("stale");
 if(!ready)throw new HoldError("identity");
 if(Date.now()<ready)throw new HoldError("early");
 const payload=JSON.stringify({feed:1752,status:"unconfirmed",queue:q.value,attempt:a.value});
 const old=await step("archiveRead",()=>get(archive,{access:"private",useCache:false}));
 if(!old)await step("archiveWrite",()=>put(archive,payload,{...opts,allowOverwrite:false}));
 else if(old.statusCode!==200||await step("archiveRead",()=>new Response(old.stream).text())!==payload)throw new HoldError("archiveConflict");
 const saved=await snapshot<unknown>(archive,"archiveVerify");
 if(JSON.stringify(saved.value)!==payload)throw new HoldError("archiveMismatch");
 if((await snapshot<Attempt>(attempt,"attemptVerify")).etag!==a.etag)throw new HoldError("attemptChanged");
 const current=await snapshot<Batch>(queue,"queueRead");
 const meta=await queueMeta();
 if(initial.etag!==meta.etag||initial.size!==meta.size||
    initial.uploadedAt.getTime()!==meta.uploadedAt.getTime())throw new HoldError("queueChanged");
 if(current.etag!==q.etag||current.raw!==q.raw)throw new HoldError("queueContent");
 if(Buffer.byteLength(q.raw,"utf8")!==meta.size)throw new HoldError("queueSize");
 const held={...q.value,items:[],until:0,hold219:{status:"unconfirmed",at:Date.now(),archive,attemptAt:a.value.time}};
 await step("queueWrite",()=>put(queue,JSON.stringify(held),{...opts,allowOverwrite:true,ifMatch:meta.etag}));
 return ready;
}
