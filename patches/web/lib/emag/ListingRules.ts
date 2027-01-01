import {dispatchReady,valid,cents,type Live,type Offer} from "./LiveRules";
export type Item=Live&{inventoryPolicy?:string;vendor:string;web:string;option:string;images:string[];description:string;variantImage?:string|null;options?:{name:string;value:string}[];category?:string};
export type Approval={id:string;ean:string;category:string;sku:string;variant:string;brand:string;gross:number;units:number;handlingDays?:1|10|12;phrase:string;pnk?:string;option?:string;version?:number};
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
 "8692952160677": "45707450319115",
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
const knownOptions:Record<string,{id:string;sku:string;option:string;label:string;title?:string}>={
 // Read only the exact full model option, never infer from a partial colour.
 "3560231010720":{"id":"53474762522891","sku":"186503M","option":"Неуточнен / Стифиращ се трапезен стол Hesperide Axant, Алуминий с принт, Лен и мед","label":"Цвят Лен и мед, алуминий с принт","title":"Градински трапезен стол Hesperide Axant, Алуминий"},
 "3560231024406":{"id":"53474762785035","sku":"210551B","option":"Неуточнен / Трапезен стол Hesperide Oryon, Алуминий, Махагон","label":"Цвят Махагон","title":"Градински трапезен стол Hesperide Oryon, Алуминий"},
 "3560231115777":{"id":"53474757968139","sku":"197157H","option":"Неуточнен / Парасол на стойка Hesperide Melhia, Olefin, Кафе","label":"Цвят Кафе, Olefin","title":"Градински чадър със странична стойка Hesperide Melhia"},
 "3560231116446":{"id":"53474757705995","sku":"197159H","option":"Неуточнен / Парасол Hesperide Melhia, 4 x 3 м, Олефин, Кафе","label":"Цвят Кафе, 4 x 3 м, олефин","title":"Градински чадър със странична стойка Hesperide Melhia"},
 "3560231116521":{"id":"53474758820107","sku":"197160H","option":"Неуточнен / Парасол Melhia Hesperide, Олефин, Кафе","label":"Цвят Кафе, олефин","title":"Градински чадър със странична стойка Hesperide Melhia Multi"},
 "3560231139827":{"id":"53474761933067","sku":"210546A","option":"Неуточнен / за 12 души с плъзгащо удължение Hesperide Piazza, Стъкло с принт, Трюфел и кафе","label":"Цвят Трюфел и кафе, стъкло с принт, 12 места","title":"Разтегателна градинска маса Hesperide Piazza"},
 "3560231219352":{"id":"53474772713739","sku":"207301H","option":"Неуточнен / плат, Крем","label":"Цвят Крем, плат","title":"Трапезен стол atmosphera Raven"},
 "3560231328610":{"id":"53474762129675","sku":"210563D","option":"Неуточнен / Кръгла градинска маса Hesperide Oryon, Алуминий и стъкло, Олово","label":"Цвят Олово, със стъкло","title":"Градинска кръгла маса Hesperide Oryon, Алуминий"},
 "3560231342814":{"id":"53474762916107","sku":"165852S","option":"Неуточнен / Шезлонг Hesperide Decima, Алуминиев, Ебен","label":"Цвят Ебен, алуминий","title":"Сгъваем шезлонг Hesperide Decima"},
 "3560231343064":{"id":"53474761081099","sku":"205239H","option":"Неуточнен / Шезлонг с колела Hesperide Jimani, Алуминий, Ебен","label":"Цвят Ебен","title":"Сгъваем шезлонг с колелца Hesperide Jimani, Алуминий"},
 "3560231400941":{"id":"53474762260747","sku":"196810N","option":"Неуточнен / Стол за хранене Hesperide Essentia, Алуминий, Оловен","label":"Цвят Оловен","title":"Градински трапезен стол Hesperide Essentia, Алуминий"},
 "3560231424886":{"id":"53474761113867","sku":"205239I","option":"Неуточнен / Шезлонг Hesperide Jimani, Алуминий, Махагон","label":"Цвят Махагон","title":"Сгъваем шезлонг с колелца Hesperide Jimani, Алуминий"},
 "3560231424923":{"id":"53474761212171","sku":"139093F","option":"Неуточнен / Лежанка Hesperide Allure, Алуминий, Тъмно кафяв","label":"Цвят Тъмнокафяв","title":"Сгъваем шезлонг Hesperide Allure Athea, Алуминий"},
 "3560231426460":{"id":"53474762064139","sku":"205077C","option":"Неуточнен / с плъзгащо удължение за 10 души Hesperide Evasion, Алуминий с принт, Лен и махагон","label":"Цвят Лен и махагон, алуминий с принт, 10 места","title":"Разтегателна градинска маса Hesperide Evasion"},
 "3560231426828":{"id":"53474762490123","sku":"186503T","option":"Неуточнен / Стол за хранене Hesperide Axant, Алуминий, Цвят Тъмен махагон","label":"Цвят Тъмен махагон","title":"Градински трапезен стол Hesperide Axant, Алуминий"},
 "3560231427641":{"id":"53474762227979","sku":"196810O","option":"Неуточнен / Стол за хранене Hesperide Essentia, Алуминий, Махагон","label":"Цвят Махагон","title":"Градински трапезен стол Hesperide Essentia, Алуминий"},
 "3560231459826":{"id":"53474762096907","sku":"205023B","option":"Неуточнен / Кръгла градинска маса Hesperide Oraclion, Алуминий, Меден дъб","label":"Цвят Меден дъб","title":"Градинска кръгла маса Hesperide Oraclion, Алуминий"},
 "3560231471262":{"id":"53474762031371","sku":"196808F","option":"Неуточнен / Квадратна разтегателна градинска маса с автоматично удължение за 10 души Hesperide Evasion, Алуминий с принт, Лен и махагон","label":"Цвят Лен и махагон, с принт, 10 места, квадратна","title":"Разтегателна градинска маса Hesperide Evasion, Алуминий"},
 "3560231473143":{"id":"53474758590731","sku":"171256V","option":"Неуточнен / Парасол Hesperide Manoa, 3 м, Глинен кафяв","label":"Цвят Глинен кафяв, 3 м","title":"Градински чадър със странична стойка Hesperide Manoa"},
 "3560232729140":{"id":"53474762359051","sku":"196810C","option":"Неуточнен / Стифиращ се трапезен стол Hesperide Essentia, Алуминий, Маслинен и графит","label":"Цвят Маслинен и графит","title":"Градински трапезен стол Hesperide Essentia, Алуминий"},
 "3560232729164":{"id":"53474762391819","sku":"196810D","option":"Неуточнен / Стифиращ се трапезен стол Hesperide Essentia, Алуминий, Тюркоазен и графит","label":"Цвят Тюркоазен и графит","title":"Градински трапезен стол Hesperide Essentia, Алуминий"},
 "3560232729188":{"id":"53474762293515","sku":"196810E","option":"Неуточнен / Стифиращ се трапезен стол Hesperide Essentia, Алуминий, Венге и пралина","label":"Цвят Венге и пралина","title":"Градински трапезен стол Hesperide Essentia, Алуминий"},
 "3560232729225":{"id":"53474762424587","sku":"196810G","option":"Неуточнен / Стифиращ се трапезен стол Hesperide Essentia, Алуминий, Лен и глина","label":"Цвят Лен и глина","title":"Градински трапезен стол Hesperide Essentia, Алуминий"},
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
// Merchant approval 2026-12-30: only these 19 new listings, eMAG BG only.
// Net sale >= cost / 0.70, before commission. Round up in net cents, preserve VAT round-trip.
const marginVariants:Record<string,string>={
 "8430852876966": "45180578398475",
 "8435476282278": "51441671405835",
 "8435476279780": "51441656234251",
 "8435476279735": "51441656201483",
 "8433774747444": "44355240460555",
 "8435476275270": "51441674682635",
 "8435476288713": "51441653514507",
 "3560232712418": "52129827651851",
 "3560232959660": "53458726158603",
 "3560232694615": "46554728530187",
 "3560232995835": "46554728694027",
 "3560231624828": "46554704281867",
 "3560232573217": "46618521370891",
 "3560232659102": "46106843054347",
 "3560237548876": "52106141073675",
 "3560237549125": "45916941517067",
 "3560238695883": "46554703855883",
 "8433774744702": "44580068425995",
 "8433774744467": "44579906715915"
};
export function hasMarginFloor(ean:string,variant:string){
 return !!variant&&marginVariants[ean]===variant;
}
export function draftGross(v:Item){
 if(!hasMarginFloor(v.ean,v.variant)||!v.taxable||cents(v.gross)<=0)return v.gross;
 const cost=Number(v.cost);
 if(!Number.isFinite(cost)||cost<=0||cost>1000000)return v.gross;
 const costCents=Math.ceil(cost*100-1e-8);
 let net=Math.ceil(costCents*10/7);
 while(Math.round(net*6/5)*7<costCents*12)net++;
 const gross=Math.round(net*6/5);
 return gross>cents(v.gross)?(gross/100).toFixed(2):v.gross;
}
export function feedVariant(v:Item){
 const sku=feedPart(v),photo=officialPhoto(v);
 return {...v,sku,gross:draftGross(v),...(photo?{images:[photo],variantImage:photo}:{})};
}
export function variantLabel(v:Item){
 if(v.option==="Default Title")return "";
 const opts=v.options;
 const known=knownOptions[v.ean];
 if(known&&(!known.title||known.title===v.title)&&known.id===v.variant&&known.sku===v.sku&&known.option===v.option&&opts?.map(o=>o.value).join(" / ")===known.option&&opts?.length===2&&opts[0].name==="Цвят"&&opts[1].name==="Модел"&&v.variantImage&&v.variantImage===v.images[0])return known.label;
 if(!opts?.length||!v.option?.trim()||opts.map(x=>x.value).join(" / ")!==v.option||
  opts.some(o=>!o.value.trim()||!o.name.trim()||/[<>\u0000-\u001f]/.test(o.name+o.value)||/^(Default Title|различни|микс|асорти|неуточнен|неуточнена)$/i.test(o.value.trim())))throw Error("option");
 if(!v.variantImage||v.variantImage!==v.images[0])throw Error("photo");
 return opts.flatMap(o=>{
  if(o.name==="Модел"){
   if(/^212701[AB]$/.test(v.sku)&&v.title==="Кутия за съхранение 5five Mix & Modul Zebra"&&o.value==="& Modul Zebra, 31x31 cm")return ["Размер 31x31 cm"];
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
 if(v.ean==="3560238611241"&&v.sku==="195841B"&&v.option==="Бебешки отпечатъци"){
  const start=text.indexOf("<h3>Бебешки отпечатъци — Aniel, 195841B</h3>");
  if(start<0||!text.slice(start).includes("плюшено мече"))throw Error("option");
  return text.slice(start);
 }
 if(v.option==="Default Title")return text;
 // This single disclosure is the entire colour-neutral description, not a variant selector.
 if(/^155688[AICF]$/.test(v.sku)&&v.title==="Ваза atmosphera Uly, 73cm, Стъкло"&&
    text.startsWith('<details class="disclosure disclosure--row"')&&!/<summary/i.test(text)&&
    (text.match(/<details/gi)||[]).length===1&&text.includes("Рециклирано стъкло")&&/73\s+см/.test(text)){
    const start=text.indexOf("<p>"),end=text.lastIndexOf("</ul>");
    if(start>=0&&end>start)return text.slice(start,end+5);
 }
 if(/<details\b/i.test(text)){
  const matches=Array.from(text.matchAll(/<details[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi))
   .filter(m=>{
    const heading=m[1].trim().replace(/&amp;/g,"&");
    if(v.options?.length===1){
     const key=v.options[0].name;
     if(["Цвят","Декор"].includes(key)&&heading===key+": "+v.option)return true;
     if(key==="Цвят"&&/^125869[XMYW]$/.test(v.sku)&&(", "+heading+", ").includes(", "+v.option+" / "+v.title+", "))return true;
     if(key==="Цвят"&&/^146201[PDFALRK]$/.test(v.sku)&&v.title.includes("Linah, 30x50")&&(", "+heading+", ").includes(", "+v.option+" / nah, 30x50 cm, "))return true;
     if(v.sku==="193825A"&&v.title==="Ваза atmosphera Donut, 25 cm"&&v.option==="25 cm")return heading===v.option;
    }
    const names=", "+heading.replace(/^Вариант:\s*/i,"").trim()+", ";
    if(names.includes(", "+v.option+", "))return true;
    return v.options?.length===2&&v.options[0].name==="Цвят"&&v.options[1].name==="Материал"&&
      names.includes(", "+v.options[0].value+", ")&&((v.title==="Трапезен стол atmosphera Tyka"&&/^131255[AGHI]$/.test(v.sku)&&["Шенил","Полиестер"].includes(v.options[1].value))||m[2].toLowerCase().includes(v.options[1].value.toLowerCase())||
       v.options[1].value==="Метал"&&/изработен[аои]? от (?:висококачествена )?стомана/i.test(m[2]));
   });
  if(matches.length!==1)throw Error("option");
  text=matches[0][2].trim();
 }
 return text.replace(/Изберете <strong>Бял<\/strong> или <strong>Златист<\/strong> от опцията „Цвят“\.\s*/g,"");
}
// Only for #1752. Keep the approved stock class fixed until eMAG downloads the XML.
export function draftTerms(v:Pick<Item,"qty"|"inventoryPolicy"|"dispatchUntil">):{units:number;handlingDays:1|10}{
 if(v.qty===null||!Number.isSafeInteger(v.qty))throw Error("commercial");
 if(v.qty>0)return {units:v.qty,handlingDays:1};
 if(v.inventoryPolicy!=="CONTINUE")throw Error("commercial");
 return {units:dispatchReady(v)?3:0,handlingDays:10};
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
   const olia:Record<string,string>={"53094796230923":"103134H","53094796067083":"103133","53094796198155":"103134G","53094796132619":"103134","53094796329227":"103136","53094796099851":"103134B"};
   const name=olia[v.variant]===v.sku&&v.title==="Свещ без аромат atmosphera Olia, Топка, Диаметър 1"?v.title.replace(", Диаметър 1",""):v.title;
   const m=mirrorSpec(v);
   // #1752 only. The shared Lise title describes the beige variant. Retain the verified variant colour once.
   const liseColour:Record<string,string>={
     "3560231005221:52383117082891:213342A":"Цвят Сив",
     "3560231005238:52383117017355:213342B":"Цвят Бежов",
     "3560231005252:52383117050123:213342C":"Цвят Зелен"
   };
   const lise=liseColour[[v.ean,v.variant,v.sku].join(":")];
   const shared=lise&&name==="Кош за пране 5five Lise, Бежов, 33x33x53 cm";
   if(shared&&label!==lise)throw Error("option");
   const base=shared?name.replace(", Бежов,",","):name;
   const title=(m?base.replace(m.from+" cm",m.to+" см"):base)+(label?", "+label:"");
   if(title.length>255)throw Error("longTitle");
   const gross=cents(v.gross),rounded=Math.round(gross*5/6),net=Math.round(rounded*6/5)===gross?rounded:Math.round(gross*500/6)/100;
   const terms=draftTerms(v);
   if(terms.handlingDays!==(b.handlingDays??1)||!Number.isSafeInteger(b.units)||terms.units>b.units||
      (terms.handlingDays===10&&(b.units!==terms.units||b.version!==2)))throw Error("commercial");
   if(gross!==b.gross||!v.taxable||Math.round(net*6/5)!==gross||!(Number(v.cost)>0&&net*0.75>Number(v.cost)*100))throw Error("commercial");
   // #1752 sellable stock: require >=30% before commission using the XML net price in 0.0001 EUR.
   if(terms.units>0&&Number(v.cost)>Math.round(net*100)*7/100000)throw Error("commercial");
   const description=descriptionFor(v);
   if(new URL(v.web).origin!=="https://homesector.bg"||!v.images.length||!v.images.slice(0,2).every(u=>new URL(u).origin==="https://cdn.shopify.com"||!!u&&u===officialPhoto(v))||!description.replace(/<[^>]*>|&nbsp;/gi," ").trim()||/<(script|iframe|form|style)\b/i.test(description))throw Error("content");
   const web=new URL(v.web);
   if(label)web.searchParams.set("variant",v.variant);
   const fields:Record<string,string>={category_id:b.category,product_id:b.id,part_number:b.sku,ean:v.ean,name:title,brand:v.vendor,description:label?"<p>"+escape(label)+"</p>"+description:description,url:label?web.href:v.web,image_1:v.images[0],...(v.images[1]?{image_2:v.images[1]}:{}),sale_price:(net/100).toFixed(Number.isInteger(net)?2:4),stock:String(terms.units),handling_time:String(terms.handlingDays)};
   if(b.pnk)fields.part_number_key=b.pnk;
   return "<product>"+Object.entries(fields).map(([k,val])=>"<"+k+">"+escape(val)+"</"+k+">").join("")+"</product>"
 });
 return '<?xml version="1.0" encoding="UTF-8"?>\n<products>\n'+entries.join("\n")+'\n</products>';
}
