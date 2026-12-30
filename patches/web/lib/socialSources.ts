import {load} from "cheerio/slim";
import {createHash} from "node:crypto";

export function parseSource(html:string,url:string,brandName:string,products=false) {
  const $=load(html);
  const base=new URL(url);
  const clean=(s:string)=>s.replace(/\s+/g," ").trim().slice(0,480);
  function link(value?:string,photo=false){
    if (!value) return "";
    try {
      const u=new URL(value,base);
      if(u.protocol!=="https:" || u.username || u.password || u.port) return "";
      if(u.hostname!==base.hostname && !(photo && /\.(atmosphera|hesperide|5five|jja-sa)\.com$/.test(u.hostname))) return "";
      if(photo && (/logo|icon|pixel|placeholder|drapeau|blank|spacer|favicon|pictogram/i.test(u.pathname) || !/\.(webp|jpg|jpeg|png|avif)$/i.test(u.pathname))) return "";
      u.hash="";
      return u.href;
    } catch {return "";}
  }
  function record(title:string,text:string,canonicalUrl:string,photos:string[]){
    const id=createHash("sha256").update(canonicalUrl).digest("hex");
    return {brandName,title,text,canonicalUrl,photos,imageUrl:photos[0],fingerprint:id,id,status:"new"};
  }
  const title=clean($("h1").first().text() || $("title").text());
  if(!title || /^(google|chatgpt|access denied|just a moment|404|forbidden|robot|captcha)/i.test(title)) return [];
  $("nav,header,footer,script,style,noscript,aside").remove();
  const images=$("img").toArray().map(el=>{
    const i=$(el);
    const src=["data-src","data-original","data-lazy-src","src"].map(a=>link(i.attr(a),true)).find(Boolean)||"";
    const a=i.closest("a[href]");
    return {src,href:link(a.attr("href")),alt:clean(i.attr("alt")||a.attr("title")||"")};
  }).filter(i=>i.src);
  if(products){
    const unique=new Set<string>();
    return images.filter(i=>{
      if(!i.href || !i.alt || !/pouf|lampe/i.test(i.alt) || !/[-_]\d+\.html|\/p\//.test(i.href) || unique.has(i.href))return false;
      unique.add(i.href);return true;
    }).slice(0,6).map(i=>record(i.alt,i.alt,i.href,images.filter(p=>p.href===i.href).map(p=>p.src).slice(0,4)));
  }
  const og=link($('meta[property="og:image"]').attr("content"),true);
  const photos=Array.from(new Set([og,...images.filter(i=>!i.href || i.href===url).map(i=>i.src)])).filter(Boolean).slice(0,4);
  const text=clean($('meta[name="description"]').attr("content") || $("article p,main p").first().text() || title);
  return [record(title,text,url,photos)];
}
