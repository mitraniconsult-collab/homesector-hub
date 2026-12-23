import {createHash} from "node:crypto";
import {read,save} from "@/lib/emag/LiveService";
import {inspect,type Batch} from "@/lib/emag/Batch";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function GET(req:Request){
 const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"};
 const ref=new URL(req.url).searchParams.get("ref")||"";
 if(createHash("sha256").update(ref).digest("hex")!=="ccf0de9882c4b6dade35a1f4872e772a75f7dfda16b782520dcac7802b000a41")return new Response(null,{status:404,headers});
 try{
   const q=await read<Batch>("listing-queue");
   if(!q||!q.items.length||!Number.isSafeInteger(q.until)||Date.now()>=q.until)return new Response(null,{status:404,headers});
   const x=await inspect(q.items.map(b=>b.ean),q.items);
   if(x.stamp!==q.stamp||x.current?.created!==q.created||x.items.length!==q.items.length||!x.xml||Date.now()>=q.until)throw Error("read");
   const xml=x.xml;
   await save("listing-attempt",{time:Date.now(),ids:q.items.map(b=>b.id)});
   return new Response(xml,{headers:{...headers,"content-type":"application/xml; charset=utf-8","content-length":String(Buffer.byteLength(xml,"utf8"))}})
 }catch(e){console.warn("eMAG listing check",e instanceof Error&&/^(identity|product|configuration|commercial|content|read|worker)$/.test(e.message)?e.message:"unavailable");return new Response(null,{status:503,headers})}
}