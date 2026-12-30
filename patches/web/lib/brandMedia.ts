import {load} from "cheerio/slim";
export function inspect(html:string,page:string,sku:string) {
  const $=load(html);
  const domain=new URL(page).hostname.replace(/^www\./,"");
  const photos=new Map<string,string>(),videos=new Set<string>();
  const rank=(s:string)=>s.includes("/large/")?3:s.includes("/medium/")?2:s.includes("/mini/")?0:1;
  const declared=$('[itemprop="sku"]').toArray().map(e=>($(e).attr("content")||$(e).text()).trim());
  const json= $('script[type="application/ld+json"]').toArray().map(e=>$(e).text()).join("\n");
  $("script,style,footer,header,nav,aside").remove();
  const refs=Array.from($.root().text().matchAll(/(?:R(?:é|e)?f(?:érence)?|Rif|Articolo|Artikelnummer)\.?\s*[:.]?\s*(\d{5,8}[a-z]?)\b/gi),m=>m[1]);
  const match=!!sku && [...refs,...declared,...Array.from(json.matchAll(/"sku"\s*:\s*"(\d+[A-Za-z]?)"/g),m=>m[1])].some(r=>r.toUpperCase()===sku);
  const safe=(s?:string)=>{
    if(!s)return;
    try{
      const u=new URL(s.trim(),page);
      if(u.protocol!=="https:"||u.port||u.username||u.password)return;
      const h=u.hostname;
      if(/^(?:www\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be|player\.vimeo\.com)$/.test(h) && /^\/(?:embed\/|video\/|watch\?|[\w-]{11}$)/.test(u.pathname+u.search)){
        const id=u.pathname.match(/^\/embed\/([a-zA-Z0-9_-]{11})$/)?.[1];
        videos.add(id && h.includes("youtube") ? "https://www.youtube.com/watch?v="+id : u.href);return;
      }
      if(![domain,"jja-sa.com"].some(d=>h===d||h.endsWith("."+d)))return;
      if(/\.(?:mp4|webm|mov)$/i.test(u.pathname))videos.add(u.href);
      if(!match || !/\.(?:jpe?g|webp|avif|png)$/i.test(u.pathname)||/logo|pixel|placeholder|banner|icon|spacer|blank/i.test(u.pathname))return;
      const code=page.match(/-(\d+)\.html/)?.[1];
      if((code && u.pathname.toLowerCase().includes("01w"+code.padStart(6,"0"))) || u.pathname.includes(sku)) {
        const key=u.pathname.replace(/\/(large|medium|mini)\//,"/");
        const old=photos.get(key);
        if(!old||rank(u.pathname)>rank(old))photos.set(key,u.href);
      }
    }catch{}
  };
  $('meta[property="og:image"],meta[property^="og:video"],img,video,source,iframe,a[href]').each((_,e)=>{
    for(const a of ["content","data-zoom-image","data-src","data-original","data-video","data-lazy-src","src","href"])safe($(e).attr(a));
  });
  return {match,photos:Array.from(photos.values()).slice(0,12),videos:Array.from(videos).slice(0,6)};
}
