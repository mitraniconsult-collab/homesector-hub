import {parseSource} from "@/lib/socialSources";
import {defaultBrands} from "@/lib/socialDefaults";

export const runtime="nodejs";
export const maxDuration=30;

export async function POST(){
  const pages=defaultBrands.filter(b=>b.enabled).flatMap(b=>
    (b.id==="atmosphera" ? ["https://www.atmosphera.com/fr/meubles/salon/poufs.html","https://www.atmosphera.com/fr/luminaires/lampes-a-poser.html"] :
    b.collectorUrls.filter(url=>url.includes("/blog"))).map(url=>({url,brand:b})));
  const results=await Promise.all(pages.map(async ({url,brand})=>{
    try {
      const r=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(11000),next:{revalidate:21600}});
      if(!r.ok || !r.headers.get("content-type")?.includes("text/html")) return [];
      const html=await r.text();
      if(html.length>3500000) return [];
      return parseSource(html,url,brand.name,brand.id==="atmosphera");
    } catch {return [];}
  }));
  const items=Array.from(new Map(results.flat().map(i=>[i.id,i])).values());
  return Response.json({items,checked:pages.length,empty:results.filter(r=>!r.length).length});
}
