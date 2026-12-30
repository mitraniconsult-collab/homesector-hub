import { BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { recordKey, validEntry, type Entry } from "@/lib/socialLibrary";

export const runtime = "nodejs";
const path = process.env.VERCEL_ENV === "production" ? "social/library-v1.json" : "social-preview/library-v1.json";
const json = (body: object, status = 200) => Response.json(body, {status, headers:{"Cache-Control":"private, no-store"}});
const conflict = () => json({error:"Има по-нов запис. Копирайте текста и презаредете библиотеката."},409);
const unavailable = () => json({error:"Няма достъп до частното хранилище. Локалните материали са запазени."},503);

async function read() {
  const file = await get(path,{access:"private",useCache:false});
  if (!file) return {version:"", entries:[] as Entry[]};
  if (file.statusCode !== 200) throw Error("Read failed");
  const entries: Entry[] = await new Response(file.stream).json();
  if (!Array.isArray(entries) || !entries.every(validEntry)) throw Error("Invalid records");
  return {version:file.blob.etag,entries};
}

export async function GET() {
  try { return json(await read()); } catch { return unavailable(); }
}

export async function POST(req: Request) {
  const body = await req.json().catch(()=>null);
  if (!validEntry(body?.entry) || typeof body.version !== "string" || typeof body.edit !== "boolean")
    return json({error:"Проверете марката, заглавието, HTTPS адресите и правата за употреба."},400);
  const {brand,url,title,media,draft,rights,approved} = body.entry as Entry;
  const entry = {brand,url,title,media,draft,rights,approved};
  try {
    const {entries,version} = await read();
    if (version !== body.version) return conflict();
    const key = recordKey(entry);
    const index = entries.findIndex(item => recordKey(item) === key);
    if (!body.edit && index >= 0) return json({error:"Материалът вече съществува. Отворете го от библиотеката."},409);
    if (body.edit && index < 0) return conflict();
    if (index >= 0) entries.splice(index,1);
    entries.unshift(entry);
    const data = JSON.stringify(entries);
    if (Buffer.byteLength(data) > 3500000) return json({error:"Библиотеката достигна лимита за пилотния период."},413);
    const result = await put(path,data,{access:"private",addRandomSuffix:false,
      contentType:"application/json",allowOverwrite:!!version,...(version ? {ifMatch:version} : {})});
    return json({version:result.etag,entries});
  } catch (e) { return e instanceof BlobPreconditionFailedError ? conflict() : unavailable(); }
}
