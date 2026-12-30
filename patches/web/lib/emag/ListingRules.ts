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
// Feed 1752 only. Blank Shopify SKUs use their unique, verified EAN on these specific variants.
const partByEAN:Record<string,string>={
 "8433774744702": "44580068425995",
 "8430852876966": "45180578398475",
 "8433774747444": "44355240460555",
 "8433774744467": "44579906715915",
 "8433774739951": "44579913171211",
 "8430852909985": "44404618789131",
 "8430852909992": "44404619673867",
 "8430852910417": "44404746158347",
 "8430852910424": "44404746223883",
 "8430852520081": "52105874833675",
 "8433774742012": "44579919560971",
 "8435476277434": "45365743583499",
 "8435476277458": "45365743616267",
 "0634158800641": "45485498597643",
 "8435476258006": "44580264542475",
 "8435476265578": "45365737390347",
 "8435476270633": "45365737488651",
 "8435476278530": "45365743845643"
};
export function feedPart(x:{variant:string;sku:string;ean:string}){
 return !x.sku?.trim()&&valid(x.ean)&&partByEAN[x.ean]===x.variant?x.ean:x.sku;
}
// Hespéride product pages checked by reference and colour. Do not mix gallery colours.
const photos:Record<string,{id:string;sku:string;color:string;url:string}>={
 "3560231002688": {
  "id": "53464279941387",
  "sku": "210898F",
  "color": "Графит",
  "url": "https://www.hesperide.com/en/phototheque/hesperide.com/98000/prodfp/00W097834A.jpg"
 },
 "3560231016357": {
  "id": "53531082457355",
  "sku": "211216A",
  "color": "Графит",
  "url": "https://www.hesperide.com/en/phototheque/hesperide.com/98000/prodfp/00W097849A.jpg"
 },
 "3560231016371": {
  "id": "53531082424587",
  "sku": "211216B",
  "color": "Глина",
  "url": "https://www.hesperide.com/fr/phototheque/hesperide.com/96250/prodfp/00W096118A.jpg"
 },
 "3560231016395": {
  "id": "53531082391819",
  "sku": "211216C",
  "color": "Лавров",
  "url": "https://www.hesperide.com/en/phototheque/hesperide.com/98000/prodfp/00W097861A.jpg"
 },
 "3560231016432": {
  "id": "53531082326283",
  "sku": "211216E",
  "color": "Махагон",
  "url": "https://www.hesperide.com/fr/phototheque/hesperide.com/96250/prodfp/00W096121A.jpg"
 }
};
function officialPhoto(v:Item){
 const p=photos[v.ean];
 return p&&p.id===v.variant&&p.sku===v.sku&&v.option===p.color&&v.options?.length===1&&v.options[0].name==="Цвят"&&v.options[0].value===p.color?p.url:"";
}
const knownOptions:Record<string,{id:string;sku:string;option:string;label:string}>={
 "3560231039615": {
  "id": "53474752463115",
  "sku": "174323D",
  "option": "Неуточнен / Рипс",
  "label": "Цвят Зелен селадон, Модел Рипс"
 },
 "3560233814937": {
  "id": "53474716287243",
  "sku": "127152D",
  "option": "Неуточнен / Star",
  "label": "Модел Star"
 }
};
// Official Atmosphera dimensions in cm. Require confirmation in the technical block.
const mirrors:Record<string,{id:string;sku:string;from:string;to:string;measure:string}>={
 "3560231147105": {
  "id": "52756371603723",
  "sku": "215524",
  "from": "31×40",
  "to": "31 × 40,5",
  "measure": "31 × 1,5 × 40,5"
 },
 "3560231129118": {
  "id": "52756371702027",
  "sku": "213854",
  "from": "75×33",
  "to": "75,5 × 35",
  "measure": "35 × 3 × 75,5"
 },
 "3560231150556": {
  "id": "52756371144971",
  "sku": "215582",
  "from": "106×71",
  "to": "106,5 × 71",
  "measure": "71 × 3,3 × 106,5"
 }
};
export function mirrorSpec(v:Item){
 const m=mirrors[v.ean];
 if(!m||m.id!==v.variant||m.sku!==v.sku||!v.title.includes(m.from+" cm")||!v.description.includes(m.measure+" см")||!v.description.includes(m.from.replace("×"," × ")+" см"))return;
 return m;
}
export function feedVariant(v:Item){
 const sku=feedPart(v),photo=officialPhoto(v);
 return {...v,sku,...(photo?{images:[photo],variantImage:photo}:{})};
}
export function variantLabel(v:Item){
 if(v.option==="Default Title")return "";
 const opts=v.options;
 const known=knownOptions[v.ean];
 if(known&&known.id===v.variant&&known.sku===v.sku&&known.option===v.option&&opts?.map(o=>o.value).join(" / ")===known.option&&opts?.length===2&&opts[0].name==="Цвят"&&opts[1].name==="Модел"&&v.variantImage&&v.variantImage===v.images[0])return known.label;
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
 const m=mirrorSpec(v);
 if(m)text=text.replaceAll(m.from.replace("×"," × ")+" см",m.to+" см");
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
   const m=mirrorSpec(v);
   const title=(m?name.replace(m.from+" cm",m.to+" см"):name)+(label?", "+label:"");
   if(title.length>255)throw Error("longTitle");
   const gross=cents(v.gross),rounded=Math.round(gross*5/6),net=Math.round(rounded*6/5)===gross?rounded:Math.round(gross*500/6)/100;
   if(gross!==b.gross||!v.taxable||Math.round(net*6/5)!==gross||!(Number(v.cost)>0&&net*0.75>Number(v.cost)*100)||!Number.isSafeInteger(v.qty)||!v.qty||v.qty<1||v.qty>b.units)throw Error("commercial");
   const description=descriptionFor(v);
   if(new URL(v.web).origin!=="https://homesector.bg"||!v.images.length||!v.images.slice(0,2).every(u=>new URL(u).origin==="https://cdn.shopify.com"||!!u&&u===officialPhoto(v))||!description.replace(/<[^>]*>|&nbsp;/gi," ").trim()||/<(script|iframe|form|style)\b/i.test(description))throw Error("content");
   const web=new URL(v.web);
   if(label)web.searchParams.set("variant",v.variant);
   const fields:Record<string,string>={category_id:b.category,product_id:b.id,part_number:b.sku,ean:v.ean,name:title,brand:v.vendor,description:label?"<p>"+escape(label)+"</p>"+description:description,url:label?web.href:v.web,image_1:v.images[0],...(v.images[1]?{image_2:v.images[1]}:{}),sale_price:(net/100).toFixed(Number.isInteger(net)?2:4),stock:String(v.qty)};
   if(b.pnk)fields.part_number_key=b.pnk;
   return "<product>"+Object.entries(fields).map(([k,val])=>"<"+k+">"+escape(val)+"</"+k+">").join("")+"</product>"
 });
 return '<?xml version="1.0" encoding="UTF-8"?>\n<products>\n'+entries.join("\n")+'\n</products>';
}