import {valid,cents,type Live,type Offer} from "./LiveRules";
export type Item=Live&{vendor:string;web:string;option:string;images:string[];description:string};
export type Approval={id:string;ean:string;category:string;sku:string;variant:string;brand:string;gross:number;units:number;phrase:string;pnk?:string};
// Only EANs individually checked in the eMAG BG catalog. Reserve a separate numeric range.
// Pin the exact ID per variant. An overlap is a hard stop, never an update by SKU.
export function listingId(variant:string){
 if(!/^\d{9,19}$/.test(variant))throw Error("variant");
 return "8"+variant.slice(-8)
}
export const reviewed:Approval[]=[
 {id:"829074955",ean:"3560239385202",variant:"53292329074955",sku:"117196",brand:"5five",category:"1658",phrase:"24 щипки",gross:600,units:21},
 {id:"829107723",ean:"3560239385219",variant:"53292329107723",sku:"117197",brand:"5five",category:"1658",phrase:"32 щипки",gross:1500,units:16}
];
const escape=(x:string)=>x.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
export function listings(registry:Offer[],items:Item[],batch=reviewed){
 if(!registry.length||!batch.length)throw Error("registry");
 for(const key of ["id","ean","variant","sku"] as const)if(new Set(batch.map(x=>key==="sku"?x.sku.toUpperCase():x[key])).size!==batch.length)throw Error("duplicates");
 const entries=batch.map(b=>{
   const matches=items.filter(x=>x.ean===b.ean);
   if(b.id!==listingId(b.variant)||!valid(b.ean)||matches.length!==1||registry.some(x=>x.offerId===b.id||x.ean===b.ean||x.sku.toUpperCase()===b.sku.toUpperCase()||!!b.pnk&&x.pnk===b.pnk))throw Error("identity");
   const v=matches[0];
   if(v.variant!==b.variant||v.sku!==b.sku||v.vendor!==b.brand||v.status!=="ACTIVE"||!v.online||v.option!=="Default Title"||!v.title.includes(b.phrase))throw Error("product");
   const gross=cents(v.gross),net=Math.round(gross*5/6);
   if(gross!==b.gross||!v.taxable||Math.round(net*6/5)!==gross||!(Number(v.cost)>0&&net*0.75>Number(v.cost)*100)||!Number.isSafeInteger(v.qty)||!v.qty||v.qty<1||v.qty>b.units)throw Error("commercial");
   if(new URL(v.web).origin!=="https://homesector.bg"||v.images.length<2||!v.images.slice(0,2).every(u=>new URL(u).origin==="https://cdn.shopify.com")||!v.description.trim()||/<(script|iframe|form|style)\b/i.test(v.description))throw Error("content");
   const fields:Record<string,string>={category_id:b.category,product_id:b.id,part_number:b.sku,ean:v.ean,name:v.title,brand:v.vendor,description:v.description,url:v.web,image_1:v.images[0],image_2:v.images[1],sale_price:(net/100).toFixed(2),stock:String(v.qty)};
   if(b.pnk)fields.part_number_key=b.pnk;
   return "<product>"+Object.entries(fields).map(([k,val])=>"<"+k+">"+escape(val)+"</"+k+">").join("")+"</product>"
 });
 return '<?xml version="1.0" encoding="UTF-8"?>\n<products>\n'+entries.join("\n")+'\n</products>';
}