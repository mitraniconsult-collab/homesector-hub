import {week} from "@/lib/socialWeek";
import {inspect} from "@/lib/brandMedia";
export const maxDuration=60;
export const dynamic="force-dynamic";
const videoPages=[
  "https://www.hesperide.com/fr/c/blog/actualites/decouvrir-tout-l-univers-d-hesperide-en-quelques-secondes----348.html",
  "https://www.hesperide.com/fr/c/blog/actualites/hesperide-sous-le-feu-des-projecteurs-194.html",
  "https://www.5five.com/fr/"
];
async function read(url:string,sku=""){
  try{
    const r=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(8500),next:{revalidate:21600}});
    if(r.ok && r.headers.get("content-type")?.includes("text/html")){
      const html=await r.text();
      if(html.length<3500000)return inspect(html,url,sku);
    }
  }catch{}
  return {match:false,photos:[],videos:[]};
}
async function available(product:string,sku:string):Promise<boolean|null>{
  try{
    const r=await fetch(product+".js",{redirect:"error",signal:AbortSignal.timeout(6000),next:{revalidate:300}});
    if(!r.ok)return null;
    const variant=(await r.json()).variants.find((v:{sku:string})=>v.sku===sku);
    return typeof variant?.available==="boolean"?variant.available:null;
  }catch{return null;}
}
export async function GET(){
  const pages=week.map(async p=>{
    const [media,stock]=await Promise.all([read(p.url,p.sku),available(p.product,p.sku)]);
    if(p.sku==="200484" && !media.photos.length){
      const alternate="https://www.atmosphera.com/es/p/caja-de-joyas-para-ninos--lana--85233.html";
      const other=await read(alternate,p.sku);
      if(other.match && other.photos.length)return {...other,source:alternate,sku:p.sku,available:stock};
    }
    return {...media,source:p.url,sku:p.sku,available:stock};
  });
  const videos=videoPages.map(async url=>({url,videos:(await read(url)).videos}));
  const [results,clips]=await Promise.all([Promise.all(pages),Promise.all(videos)]);
  return Response.json({results,clips},{headers:{"Cache-Control":"private, no-store"}});
}
