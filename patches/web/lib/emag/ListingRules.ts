import {valid,cents,type Live,type Offer} from "./LiveRules";
export type Item=Live&{vendor:string;web:string;option:string;images:string[];description:string;variantImage?:string|null;options?:{name:string;value:string}[];category?:string};
export type Approval={id:string;ean:string;category:string;sku:string;variant:string;brand:string;gross:number;units:number;phrase:string;pnk?:string;option?:string;version?:number};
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
export function variantLabel(v:Item){
 if(v.option==="Default Title")return "";
 const opts=v.options;
 if(!opts?.length||!v.option?.trim()||opts.map(x=>x.value).join(" / ")!==v.option||
  opts.some(o=>!o.value.trim()||!o.name.trim()||/[<>\u0000-\u001f]/.test(o.name+o.value)||/^(Default Title|различни|микс|асорти|неуточнен|неуточнена)$/i.test(o.value.trim())))throw Error("option");
 if(!v.variantImage||v.variantImage!==v.images[0])throw Error("photo");
 return opts.flatMap(o=>{
  if(o.name==="Модел"){
   if(v.sku==="164017P"&&o.value==="nah, 55x55 cm"&&v.title.endsWith("Linah"))return ["Размер 55x55 cm"];
   if(v.title.toLowerCase().includes(o.value.toLowerCase()))return [];
   if(o.value.startsWith(v.title+", "))return [o.value.slice(v.title.length+2)];
  }
  return [o.name+" "+o.value];
 }).join(", ")||v.option;
}
export function descriptionFor(v:Item){
 let text=v.description.trim();
 if(v.option==="Default Title")return text;
 if(/<details\b/i.test(text)){
  const matches=Array.from(text.matchAll(/<details[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi))
   .filter(m=>{
    const names=", "+m[1].replace(/^Вариант:\s*/i,"").trim()+", ";
    if(names.includes(", "+v.option+", "))return true;
    return v.options?.length===2&&v.options[0].name==="Цвят"&&v.options[1].name==="Материал"&&
      names.includes(", "+v.options[0].value+", ")&&(m[2].toLowerCase().includes(v.options[1].value.toLowerCase())||
       v.options[1].value==="Метал"&&/изработен[аои]? от (?:висококачествена )?стомана/i.test(m[2]));
   });
  if(matches.length!==1)throw Error("option");
  text=matches[0][2].trim();
 }
 return text.replace(/Изберете <strong>Бял<\/strong> или <strong>Златист<\/strong> от опцията „Цвят“\.\s*/g,"");
}
export function listings(registry:Offer[],items:Item[],batch=reviewed){
 if(!registry.length||!batch.length)throw Error("registry");
 for(const key of ["id","ean","variant","sku"] as const)if(new Set(batch.map(x=>key==="sku"?x.sku.toUpperCase():x[key])).size!==batch.length)throw Error("duplicates");
 const entries=batch.map(b=>{
   const matches=items.filter(x=>x.ean===b.ean);
   if(b.id!==listingId(b.variant)||!valid(b.ean)||matches.length!==1||registry.some(x=>x.offerId===b.id||x.ean===b.ean||x.sku.toUpperCase()===b.sku.toUpperCase()||!!b.pnk&&x.pnk===b.pnk))throw Error("identity");
   const v=matches[0];
   if(v.variant!==b.variant||v.sku!==b.sku||v.vendor!==b.brand||v.status!=="ACTIVE"||!v.online||!v.title.includes(b.phrase))throw Error("product");
   const label=variantLabel(v);
   if(label!==(b.option||""))throw Error("option");
   // Suppress the incomplete suffix in Shopify for Olia. Never infer a diameter.
   const name=v.variant==="53094796230923"&&v.sku==="103134H"&&v.title==="Свещ без аромат atmosphera Olia, Топка, Диаметър 1"?v.title.replace(", Диаметър 1",""):v.title;
   const title=name+(label?", "+label:"");
   if(title.length>255)throw Error("longTitle");
   const gross=cents(v.gross),rounded=Math.round(gross*5/6),net=Math.round(rounded*6/5)===gross?rounded:Math.round(gross*500/6)/100;
   if(gross!==b.gross||!v.taxable||Math.round(net*6/5)!==gross||!(Number(v.cost)>0&&net*0.75>Number(v.cost)*100)||!Number.isSafeInteger(v.qty)||!v.qty||v.qty<1||v.qty>b.units)throw Error("commercial");
   const description=descriptionFor(v);
   if(new URL(v.web).origin!=="https://homesector.bg"||!v.images.length||!v.images.slice(0,2).every(u=>new URL(u).origin==="https://cdn.shopify.com")||!description.replace(/<[^>]*>|&nbsp;/gi," ").trim()||/<(script|iframe|form|style)\b/i.test(description))throw Error("content");
   const web=new URL(v.web);
   if(label)web.searchParams.set("variant",v.variant);
   const fields:Record<string,string>={category_id:b.category,product_id:b.id,part_number:b.sku,ean:v.ean,name:title,brand:v.vendor,description:label?"<p>"+escape(label)+"</p>"+description:description,url:label?web.href:v.web,image_1:v.images[0],...(v.images[1]?{image_2:v.images[1]}:{}),sale_price:(net/100).toFixed(Number.isInteger(net)?2:4),stock:String(v.qty)};
   if(b.pnk)fields.part_number_key=b.pnk;
   return "<product>"+Object.entries(fields).map(([k,val])=>"<"+k+">"+escape(val)+"</"+k+">").join("")+"</product>"
 });
 return '<?xml version="1.0" encoding="UTF-8"?>\n<products>\n'+entries.join("\n")+'\n</products>';
}