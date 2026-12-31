export async function GET(req:Request){
 const id=new URL(req.url).searchParams.get("id")||"";
 if(!/^[ABCD]$/.test(id))return new Response(null,{status:400});
 const r=await fetch("https://www.5five.com/fr/phototheque/5five.com/4500/large/01W004450"+id+".jpg",{redirect:"error",signal:AbortSignal.timeout(12000)});
 if(!r.ok||!r.headers.get("content-type")?.startsWith("image/jpeg"))return new Response(null,{status:502});
 return new Response(r.body,{headers:{"Content-Type":"image/jpeg","Cache-Control":"private, max-age=86400"}});
}