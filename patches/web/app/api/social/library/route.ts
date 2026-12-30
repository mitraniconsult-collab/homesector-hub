import { get, list, put } from "@vercel/blob";
import { week } from "@/lib/socialWeek";
import { slotsFor, ready } from "@/lib/socialSlots";
import { recordKey, validEntry, type Entry } from "@/lib/socialLibrary";

export const runtime = "nodejs";
const path = process.env.VERCEL_ENV === "production" ? "social/library-v1.json" : "social-preview/library-v1.json";
const json = (body: object, status = 200) => Response.json(body, {status, headers:{"Cache-Control":"private, no-store"}});
const conflict = () => json({error:"Има по-нов запис. Копирайте текста и презаредете библиотеката."},409);
const unavailable = () => json({error:"Няма достъп до частното хранилище. Локалните материали са запазени."},503);

// Immutable revisions: simultaneous writers target the same next key, never overwrite.
const prefix = path.replace(".json", "/");
function revision(n:number) { return prefix + String(n).padStart(10,"0") + ".json"; }
async function read() {
  let cursor:string|undefined;
  let latest = 0;
  do {
    const page = await list({prefix,cursor,limit:1000});
    for (const blob of page.blobs) {
      const key = blob.pathname.slice(prefix.length);
      if (/^[0-9]{10}[.]json$/.test(key)) latest = Math.max(latest, Number(key.slice(0,10)));
    }
    cursor = page.cursor;
  } while (cursor);
  const file = await get(latest ? revision(latest) : path,{access:"private",useCache:false});
  if (!file && !latest) return {version:"0", entries:[] as Entry[]};
  if (!file) throw Error("Revision missing");
  if (file.statusCode !== 200) throw Error("Read failed");
  const entries: Entry[] = await new Response(file.stream).json();
  if (!Array.isArray(entries) || !entries.every(validEntry)) throw Error("Invalid records");
  return {version:String(latest),entries};
}

export async function GET() {
  try { return json(await read()); } catch { return unavailable(); }
}

export async function POST(req: Request) {
  const body = await req.json().catch(()=>null);
  if (!validEntry(body?.entry) || typeof body.version !== "string" || typeof body.edit !== "boolean")
    return json({error:"Проверете марката, заглавието, HTTPS адресите и правата за употреба."},400);
  const {brand,url,title,media,draft,rights,approved,tvVariant,tvEnabled,tvMood} = body.entry as Entry;
  let entry:Entry = {brand,url,title,media,draft,rights,approved,tvVariant,tvEnabled,tvMood};
  try {
    const {entries,version} = await read();
    if (version !== body.version) return conflict();
    const key = recordKey(entry);
    const index = entries.findIndex(item => recordKey(item) === key);
    if (!body.edit && index >= 0) return json({error:"Материалът вече съществува. Отворете го от библиотеката."},409);
    if (body.edit && index < 0) return conflict();
    const previous=entries[index];
    const fail=(error:string)=>json({error},409);
    if(body.operation==="tv"){
      if(!previous||!body.edit)return conflict();
      entry={...previous,tvVariant,tvEnabled,tvMood};
      if(!validEntry(entry))return fail("Проверете медията, варианта и правата за ТВ.");
    }else if(body.operation==="claim"||body.operation==="confirm"){
      if(!previous?.approved || !previous.rights || !previous.slots) return conflict();
      entry=previous;
      const slot=entry.slots?.find(s=>s.network===body.network && s.at===body.at);
      if(!slot)return conflict();
      if(body.operation==="claim"){
        if(!ready(entry,slot))return conflict();
        const product=week.find(p=>p.url===entry.url)!;
        const stock=await fetch(product.product+".js",{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)});
        if(!stock.ok||!(await stock.json()).variants.some((v:{sku:string;available:boolean})=>v.sku===product.sku && v.available===true))
          return fail("Няма потвърдена онлайн наличност.");
        slot.state="claimed";
      }else{
        if(slot.state!=="claimed"||typeof body.receipt!=="string"||!/^https:\/\/app\.metricool\.com\/[^\s]{1,1500}$/.test(body.receipt))return conflict();
        slot.state="scheduled";slot.receipt=body.receipt;
      }
    }else{
      if(previous?.slots?.some(s=>s.state!=="waiting"))return fail("Вече е започнало насрочване. Проверете в Metricool преди промяна.");
      if(body.operation==="schedule"){
        entry.slots=slotsFor(entry);
        if(!entry.slots.length)return fail("Няма подходящ бъдещ час, разрешена снимка или валиден текст до 2200 знака.");
      }
    }
    if (index >= 0) entries.splice(index,1);
    entries.unshift(entry);
    const data = JSON.stringify(entries);
    if (Buffer.byteLength(data) > 3500000) return json({error:"Библиотеката достигна лимита за пилотния период."},413);
    const next = Number(version)+1;
    await put(revision(next),data,{access:"private",addRandomSuffix:false,
      contentType:"application/json",allowOverwrite:false});
    return json({version:String(next),entries});
  } catch {
    const current = await read().catch(()=>null);
    return current && current.version !== body.version ? conflict() : unavailable();
  }
}

