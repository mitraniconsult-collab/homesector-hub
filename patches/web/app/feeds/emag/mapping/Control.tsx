"use client";
import ReviewSeven from "./ReviewSeven";
import Staging from "./Staging";
import {useEffect,useState} from "react";
import {categoryLabels} from "@/lib/emag/Categories";
import type {Decision} from "@/lib/emag/LiveRules";
import type {Audit} from "@/lib/emag/LiveService";
const path="/api/feeds/emag/live";
const fmt=(x:number|null)=>x&&x>0?(x/100).toFixed(2):"—";
const when=(t:number)=>new Date(t).toLocaleString("bg-BG",{timeZone:"Europe/Sofia"});
type Spec=import("@/lib/emag/Characteristics").Result;
type Review={id?:string;ean:string;title:string;category:string;details?:Spec;error?:string};
function Fields({spec}:{spec?:Spec}){
 if(!spec)return null;
 return <details><summary>{spec.source} · {spec.fields.filter(f=>f.value).length}/{spec.fields.length} попълнени</summary>
 {spec.fields.map(f=><div key={f.id}>{f.name} (№{f.id}) · <strong>{f.value||"За проверка"}</strong></div>)}
 {spec.manufacturer&&<div><a href={spec.manufacturer} target="_blank" rel="noopener noreferrer">Каталог на производителя</a></div>}<small>Shopify · {Object.entries(spec.facts).map(([k,v])=>k+" = "+v.join(" / ")).join(" · ")||"Няма извлечени стойности"}</small></details>
}
function exportDetails(rows:Review[]){
 const items=rows.map(r=>({id:r.id,ean:r.ean,name:r.title,category_id:r.category,check:r.error,source:r.details?.source,
  characteristics:r.details?.fields.flatMap(f=>f.selected.map(value=>({id:f.id,value}))),
  missing:r.details?.fields.filter(f=>!f.value).map(f=>f.name),manufacturer:r.details?.manufacturer,shopify:r.details?.facts}));
 const url=URL.createObjectURL(new Blob([JSON.stringify(items,null,2)],{type:"application/json"}));
 const a=document.createElement("a");a.href=url;a.download="emag-bg-characteristics-review.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function DraftReview({created}:{created:number}){
 const [rows,setRows]=useState<Review[]>([]),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 async function review(){
  setRows([]);setBusy(true);setMessage("Сверяване с Shopify…");
  try{
   const r=await fetch("/api/feeds/emag/batch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"draftReview",finish:created})});
   if(!r.ok)throw Error();
   const data=await r.json();setRows(data.rows);setMessage("Само за преглед. Няма запис в eMAG.");
  }catch{setMessage("Неуспешна проверка на партидата.")}finally{setBusy(false)}
 }
 return <div><button className="btn" disabled={busy} onClick={review}>Провери характеристики на черновите</button> {message}
 {rows.length>0&&<button className="btn" onClick={()=>exportDetails(rows)}>Експорт за проверка</button>}
 {rows.map(x=><div key={x.ean}>№{x.id} · {x.title} · {x.ean} {x.error&&" · "+x.error}{["3560233794765","3560231336684"].includes(x.ean)&&<p>Преди публикуване потвърдете категорията за резервен филтър против миризми за кош.</p>}{x.ean==="3560232745560"&&<p>Преди публикуване сверете ширината на пейката (26 или 27 см).</p>}<Fields spec={x.details}/></div>)}</div>
}
type Selection={positive?:boolean;receipt?:string;drafts?:boolean;key?:string;codes:string[];page:number;finish?:number};
type CatalogData={page:number;holdCount?:number;categoryCounts?:Record<string,number>;summary?:{fresh:number;attach:number}[];pages?:number;checked?:number;toCheck?:number;remaining?:number;newCount?:number;attachCount?:number;backorders?:number;schemas?:import("@/lib/emag/Characteristics").Schemas;phase:string;scanned:number;finished?:number;lookup?:string;total?:number;excluded?:number;issues?:Record<string,number>;rows:{ean:string;title:string;emag?:string;option?:string;qty:number;units?:number;category:string;match?:string;pnk?:string;details?:Spec;check?:string;emagGross?:number;supported:boolean}[]};
// Manual eMAG.bg EAN search, 2026-12-30. Informational only, never attach by title.
const reviewLabels={access:"Необходим достъп",candidate:"Кандидат за оферта",review:"Свери варианта",conflict:"Конфликт на продукта"} as const;
const reviewed:Record<string,{pnk:string;note:string;title:string;group:keyof typeof reviewLabels;sku:string}>={
 "3560233841230": {
  "pnk": "D45LY63BM",
  "title": "Ароматна свещ Ilan 130гр, Кадифено Червено Стъкло, 28ч Горене",
  "note": "Типът в eMAG е парфюмиран восък. Свери аромата.",
  "group": "review",
  "sku": "172745C"
 },
 "3560232864193": {
  "pnk": "D0WYWJ3BM",
  "title": "Изкуствен бамбук 46 см, Atmosphera, естествен, със саксия от естествени материали",
  "note": "Бамбук, 46 см",
  "group": "candidate",
  "sku": "204209"
 },
 "3560237549996": {
  "pnk": "D8KSJCMBM",
  "title": "Поставка за сапун, Green Harmony, Керамика, Зелено, 14x10x3 см",
  "note": "Green Harmony, размерите са закръглени",
  "group": "review",
  "sku": "174592"
 },
 "3560237583273": {
  "pnk": "DXNNH2YBM",
  "title": "Кутия за съхранение с 2 чекмеджета, 20 x 25 x 14,5, кафява",
  "note": "Свери материалите и размерите",
  "group": "candidate",
  "sku": "174665"
 },
 "3560239402312": {
  "pnk": "DYH7HSMBM",
  "title": "Свещ Nina XL Wildberry, Ароматна, 13,5x12,5 см, 500 гр",
  "note": "Red Berries срещу Wildberry.",
  "group": "review",
  "sku": "123000H"
 },
 "3560231051976": {
  "pnk": "D2F09C3BM",
  "title": "Комплект от 4 поставки за чаши Marble, метална поставка, 11 x 5 см",
  "note": "4 подложки, провери стойката",
  "group": "candidate",
  "sku": "212190"
 },
 "3560232708466": {
  "pnk": "D12S4MYBM",
  "title": "Тоалетна четка с опора Resin Natureo, полимер, дърво, 9,1 x H 35,5 cm",
  "note": "Natureo, провери цвета",
  "group": "candidate",
  "sku": "174613A"
 },
 "3560232782428": {
  "pnk": "D6YRXPYBM",
  "title": "Кош за пране, бежов, пластмасов, 60 литра, 35,2 x 45 x H 65,8 cm",
  "note": "Бежов, 60 л",
  "group": "candidate",
  "sku": "202408L"
 },
 "3560233808875": {
  "pnk": "DV2JNCMBM",
  "title": "Покривало за легло, Ресни, 130 х 180 см, Памук, Крем",
  "note": "Слонова кост срещу кремаво.",
  "group": "review",
  "sku": "172463A"
 },
 "3560234489660": {
  "pnk": "DKMQRFYBM",
  "title": "Комплект от 3 рафта 5five Simply Smart Edge, MDF, естествен, лесен монтаж",
  "note": "Fixy срещу Edge. Свери размера и модела.",
  "group": "review",
  "sku": "138955C"
 },
 "3560238658659": {
  "pnk": "DH7S0KMBM",
  "title": "Памучен килим, 120x170 см, зелен",
  "note": "Свери зеления десен с Jungle.",
  "group": "review",
  "sku": "164054B"
 },
 "3560239460695": {
  "pnk": "DNV0NCMBM",
  "title": "Масло с аромат на роза, 500 мл",
  "note": "Роза, 500 мл, провери серията Kili",
  "group": "candidate",
  "sku": "123099C"
 },
 "3560239460770": {
  "pnk": "D940MZMBM",
  "title": "Масло с аромат на сандалово дърво, 500 мл",
  "note": "Сандалово дърво, 500 мл, провери серията Kili",
  "group": "candidate",
  "sku": "123099I"
 },
 "3560232601927": {
  "pnk": "DHYN483BM",
  "title": "Изкуствена палма Atmosphera 52 см, в черна саксия, естествен вид, тропически декор",
  "note": "Провери модела Rivi и вида палма",
  "group": "candidate",
  "sku": "193742"
 },
 "3560237546131": {
  "pnk": "DHJ750YBM",
  "title": "Комплект кърпи 5five Premium, памук 560гр, горчица, 30х50см",
  "note": "Свери бранда и броя в комплекта.",
  "group": "review",
  "sku": "178548R"
 },
 "3560231557874": {
  "pnk": "DT5G4VMBM",
  "title": "Кош за пране Erader, плетен, 38x22xH 55 см, 45 литра",
  "note": "Разлика в обема 40 срещу 45 литра.",
  "group": "review",
  "sku": "174759"
 },
 "3560233526007": {
  "pnk": "D7VMPJ3BM",
  "title": "Холна маса, Atmosphera, модел Alix, черна, кръгъл плот 38 см и заоблен крак, елегантен аксесоар за хол и спалня, идеална за бохо, винтидж и минималистичен стил, компактна и декоративна",
  "note": "Alix, черна, Ø38 см",
  "group": "candidate",
  "sku": "206005B"
 },
 "3560234469334": {
  "pnk": "D0Q7TLMBM",
  "title": "Възглавница с жълт люляк 45x45",
  "note": "Свери десена и нюанса на охрата.",
  "group": "review",
  "sku": "146200R"
 },
 "3560238322093": {
  "pnk": "DV34L1BBM",
  "title": "Бамбуков кош за пране Sicel, 40 x 40 x 58 см",
  "note": "Вариант 65 л срещу описание за 100 л. Свери размера.",
  "group": "review",
  "sku": "160823"
 },
 "3560231042615": {
  "pnk": "D4B5KY2BM",
  "title": "Сушилник за съдове, 5five Simply Smart, 2 нива, стабилна метална конструкция с отцедник и поставка за прибори, цялостна система за организация на кухнята, модерен и функционален дизайн, 49.5x37x30 см, черен",
  "note": "2 нива, черен, 49,5 см",
  "group": "candidate",
  "sku": "190250"
 },
 "3560231558598": {
  "pnk": "D40GJX2BM",
  "title": "Етажерка за стена, метална, 48 x 12 x 20 см, желязо и MDF, златиста",
  "note": "Златист, 48 см, провери MDF",
  "group": "candidate",
  "sku": "157199A"
 },
 "3560233568908": {
  "pnk": "DM6K7N7BM",
  "title": "Маса за кафе Atmosphera ALIX кръгла, кафяви нюанси, diameter 38cm, височина 50cm",
  "note": "Провери нюанса лешник",
  "group": "candidate",
  "sku": "206005C"
 },
 "3560232679438": {
  "pnk": "DR84H73BM",
  "title": "Конзола, 5five Simply Smart, Алуминий, МДФ, Метална рамка, Имитация на естествено дърво, Тънка конструкция, За коридор, Хол, Офис, Елегантен характер, Издръжливо решение, 30 x 80 x 80 см, Кафяв",
  "note": "Черен срещу кафяв цвят. Свери рамката и рафтовете.",
  "group": "review",
  "sku": "193524"
 },
 "3560232690754": {
  "pnk": "DH7B502BM",
  "title": "Окачена етажерка, Atmosphera, Giuseppe, Стабилна конструкция с минималистичен и модерен дизайн, Лесна система за закрепване към стена, Идеална за излагане на книги, растения или декорации, Размери 49x39 см, Черна",
  "note": "Giuseppe, 49 × 39 см",
  "group": "candidate",
  "sku": "197645"
 },
 "3560233822956": {
  "pnk": "D6P7WJ3BM",
  "title": "Изкуствена трева в саксия 100 см, Atmosphera, зелена, размери на саксията 18x18x14.5 см",
  "note": "Трева в саксия, 100 см",
  "group": "candidate",
  "sku": "173056"
 },
 "3560237550015": {
  "pnk": "DYCFJCMBM",
  "title": "Четка за тоалетна Green Harmony, Ceramic, Green, 10x41 см",
  "note": "Green Harmony, закръглен диаметър",
  "group": "candidate",
  "sku": "174594"
 },
 "3560237556192": {
  "pnk": "DWRY6X3BM",
  "title": "Скрин, Atmosphera, Практична употреба, Модерен индустриален стил, Две просторни чекмеджета, Черен цвят, Здрава конструкция, Идеален за коридор или спалня",
  "note": "Конзолна маса срещу скрин",
  "group": "review",
  "sku": "114515B"
 },
 "3560238509692": {
  "pnk": "DPZ2BZMBM",
  "title": "Покривка за маса, Atmosphera, Кръгла, 180см, Бежова",
  "note": "Бежова, 180 см, провери формата",
  "group": "review",
  "sku": "103901D"
 },
 "8430852192813": {
  "pnk": "DRJL077BM",
  "title": "Керамична касичка мече с 4 цветни маркера",
  "note": "Четири цвята срещу комплект с четири маркера.",
  "group": "review",
  "sku": ""
 },
 "3560237550046": {
  "pnk": "DXKYWJ3BM",
  "title": "Килими Atmosphera, диван 120x180 см, полипропилен, син, за вътрешна/външна употреба",
  "note": "Асортимент срещу конкретен син вариант.",
  "group": "review",
  "sku": "163900"
 },
 "3560238478462": {
  "pnk": "DJH6C9YBM",
  "title": "Калъф за спално бельо, дрехи 60х45х30 см",
  "note": "Калъф за текстил 60 × 45 × 30 см.",
  "group": "candidate",
  "sku": "724129"
 },
 "3560239371724": {
  "pnk": "D68S09MBM",
  "title": "Вакуумна торба 5five Simply Smart, 100x45x15 см",
  "note": "Вакуумна чанта 100 × 45 × 15 см.",
  "group": "candidate",
  "sku": "724590"
 },
 "8430852831798": {
  "pnk": "D7L7N2YBM",
  "title": "Ароматизирана свещ Acorde, Канела, Стъклен контейнер, 30 часа горене",
  "note": "Потвърди канела, 30 часа.",
  "group": "review",
  "sku": ""
 },
 "8430852831835": {
  "pnk": "D2WVHTYBM",
  "title": "Ароматизирана свещ 30 часа с аромат на Орхидея",
  "note": "Потвърди орхидея, 30 часа.",
  "group": "review",
  "sku": ""
 },
 "3560232847745": {
  "pnk": "DMGT2N7BM",
  "title": "Дозатор за течен сапун 5five Simply Smart DUO зелен 12, 2x10, 1cm 350ml",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "200169B"
 },
 "3560238960615": {
  "pnk": "DPPD60MBM",
  "title": "Декоративна светлинна гирлянда, 10 сферични крушки, 165 см, розова",
  "note": "Потвърди нюанса на розовото.",
  "group": "review",
  "sku": "116415D"
 },
 "3560239439202": {
  "pnk": "DNR4XGMBM",
  "title": "Стенен часовник, Atmosphera Createur d'interieur, черен",
  "note": "Провери модела Ilan и цвета.",
  "group": "review",
  "sku": "126526"
 },
 "3560234519602": {
  "pnk": "D8GBRFYBM",
  "title": "Кутия за съхранение 5five Simply Smart, бамбук, 18x18x9,5 см",
  "note": "Тава срещу кутия с височина 9,5 см.",
  "group": "review",
  "sku": "150733"
 },
 "3560237555010": {
  "pnk": "DBYH7NMBM",
  "title": "Кутия за масло с нож Secret de Gourmet®, Керамика, Бамбук, 13,5х9,3х9 см, Бял",
  "note": "Различен бранд, цвят и размери на съда за масло.",
  "group": "review",
  "sku": "179609"
 },
 "3560238986127": {
  "pnk": "D1NXSPYBM",
  "title": "Фруктиера Diamond White, метал, 28 х В. 11,5 см",
  "note": "Провери височината 12 срещу 11,5 см.",
  "group": "review",
  "sku": "150039B"
 },
 "8430852135742": {
  "pnk": "D7SX042BM",
  "title": "Свещ Acorde, в стъклена ваза, Flower, 20 часа",
  "note": "Потвърди Flower и 20 часа.",
  "group": "review",
  "sku": ""
 },
 "8430852831781": {
  "pnk": "D3WVHTYBM",
  "title": "Ароматизирана свещ 30 часа с аромат на ванилия",
  "note": "Потвърди ванилия, 30 часа.",
  "group": "review",
  "sku": ""
 },
 "3560234537422": {
  "pnk": "D20MGK3BM",
  "title": "Комплект соларно фенерче и инструменти 4 в 1, преносимо соларно презареждащо се фенерче с мощни светодиоди, USB флаш, аварийно фенерче с вграден комплект инструменти, многофункционално фенерче, черно",
  "note": "Jiro е растение. В eMAG този баркод сочи към фенерче с инструменти.",
  "group": "conflict",
  "sku": "155636"
 },
 "3560238609347": {
  "pnk": "DTJPTN2BM",
  "title": "Детска нощна лампа, Atmosphera, Scott, Модел Приятелско кученце, Мек и приятен на допир материал, Дифузна светлина за спокоен сън, Безопасна за най-малките, Идеална за нощно шкафче или бюро, Весел дизайн, 15x12 см, Бяла",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "211014"
 },
 "8430852831828": {
  "pnk": "DRJN1S2BM",
  "title": "Ароматна свещ Acorde, Spa, в стъклена чаша, 30 часа",
  "note": "Потвърди Spa, 30 часа.",
  "group": "review",
  "sku": ""
 },
 "3560238542477": {
  "pnk": "D09YQBBBM",
  "title": "Фоторамка 11 снимки, 55 x 53 x 1,3 cm JJA дърво",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "114201"
 },
 "3560231533496": {
  "pnk": "DDMZ1VMBM",
  "title": "Четка с фар BALAYETTE, метал, дърво, 24x4.8x31 см",
  "note": "Провери превода и съдържанието на комплекта.",
  "group": "review",
  "sku": "164789"
 },
 "3560233017307": {
  "pnk": "DXLM872BM",
  "title": "Керамично плато във формата на лимон, Secret de Gourmet, 31x21,5x6,7см, жълто, за салати и предястия",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "207109"
 },
 "3560233506917": {
  "pnk": "DTTWGS3BM",
  "title": "Детско нощно шкафче FJELLA, 35,5 x 40 x 33 см, метеран",
  "note": "Свери дизайна Мече по снимка.",
  "group": "review",
  "sku": "205877"
 },
 "3560233534293": {
  "pnk": "D9KPT83BM",
  "title": "Сгъваем пуф с място за съхранение SMILE, Ø 30 см - панда",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "203890A"
 },
 "3560233545282": {
  "pnk": "DS57WJ3BM",
  "title": "Органайзер за кухненски принадлежности, 5five Simply Smart, 300 ml, бежов, 14x13.7x21.8 cm",
  "note": "Потвърди, че включва дозатор 4 в 1.",
  "group": "review",
  "sku": "169131C"
 },
 "8430852831842": {
  "pnk": "DFMXGCMBM",
  "title": "Подложка за пистолет за запояване, Силикон, 45x30 см, Син",
  "note": "Свещ Acorde срещу силиконова подложка за запояване.",
  "group": "conflict",
  "sku": ""
 },
 "3560231150495": {
  "pnk": "DWHRKY2BM",
  "title": "Дъска за рязане на дърво, 5five Simply Smart, Ogranik, Естествено акациево дърво, Устойчива на рязане повърхност, Ергономична дръжка с отвор за окачване, Идеална за сервиране на закуски, Модерен и класически дизайн, 35x20 см, Естествено кафяво",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "190311"
 },
 "3560231152949": {
  "pnk": "D8VPTN2BM",
  "title": "Детска нощна лампа, Atmosphera, Море, Дизайн с бродирани звездички, Мек кадифен материал, Топла и дифузна светлина за спокоен сън, Идеална за нощно шкафче или скрин, Елегантна и приятна декорация, Височина 28 см, Син",
  "note": "Свери текстила на абажура.",
  "group": "review",
  "sku": "214480"
 },
 "3560231624446": {
  "pnk": "D76G2N7BM",
  "title": "Декоративно огледало Atmosphera, ръчно изработено, 38cm, безови нюанси, стенен тип",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "188218"
 },
 "3560232639210": {
  "pnk": "DDF2DXYBM",
  "title": "Модерен стенен часовник ARIANNA, Ø 30 см",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "195205"
 },
 "3560232683954": {
  "pnk": "DD1K483BM",
  "title": "Комплект от 5 вази на поставка, Atmosphera, уникален дизайн, 28x34см",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "196703"
 },
 "3560232700323": {
  "pnk": "DZRSXFYBM",
  "title": "Балдахин за креватче, памучна муселина, височина 350 см - розов",
  "note": "Свери височина и цвят.",
  "group": "review",
  "sku": "195899B"
 },
 "3560232747076": {
  "pnk": "D8VM872BM",
  "title": "Плюшено кенгуру XL, Atmosphera, 63x36x45см, бежово, с бебе",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "200435"
 },
 "3560233592774": {
  "pnk": "DGZ7TZ2BM",
  "title": "Покривка за маса Atmosphera Velvet червено злато 140x360см",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "208584A"
 },
 "3560234474741": {
  "pnk": "D87K483BM",
  "title": "Декоративен комплект Ylang, Atmosphera, поставка за свещи, табла, 6 ароматизирани пръчици, 100мл етерично масло, 3 декоративни глобуса, 12x19см",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "148116"
 },
 "3560235597425": {
  "pnk": "DQN3872BM",
  "title": "Детско пончо, Atmosphera, розово, 60x95 см, с качулка, модел еднорог",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "174252A"
 },
 "3560238663639": {
  "pnk": "DSHZNSYBM",
  "title": "Дифузьор за ароматерапия Atmosphera Createur d'interieur, Haly, лавандула, 100 мл",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "164938N"
 },
 "3560238918111": {
  "pnk": "DL3DFFYBM",
  "title": "Стопер за врата - бежов",
  "note": "Различни цветове срещу бежов.",
  "group": "review",
  "sku": "131778B"
 },
 "3560239696780": {
  "pnk": "DNHRTN3BM",
  "title": "Холна масичка от дърво и метал, шестоъгълна плот с шарки, модерен дизайн, който отговаря на много интериори",
  "note": "Осмоъгълен срещу шестоъгълен плот.",
  "group": "review",
  "sku": "156955"
 },
 "8430852910615": {
  "pnk": "D9FZSVYBM",
  "title": "Стъклен диспенсър, 360 мл",
  "note": "410 мл срещу 360 мл.",
  "group": "review",
  "sku": ""
 },
 "3560231013608": {
  "pnk": "D3GYY72BM",
  "title": "Лампа LITO, 20x24,5 см, модерен дизайн, метал, оранжева",
  "note": "Охра срещу оранжево. Свери нюанса.",
  "group": "review",
  "sku": "210363H"
 },
 "3560231157258": {
  "pnk": "DYSF5M7BM",
  "title": "Пуф Atmosphera с кутия за съхранение, тапициран, безов, 38x38x38 см",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "214227B"
 },
 "3560231625788": {
  "pnk": "DL9T483BM",
  "title": "Плюшена играчка, Крокодил, Atmosphera, 80x16x23см, зелен",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "188232"
 },
 "3560231637255": {
  "pnk": "DTJ8KY7BM",
  "title": "Много тесен етажер за баня на колелца 5five Simply Smart, 3 рафта, MDF, ширина 15 см, бял",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "174762I"
 },
 "3560232676871": {
  "pnk": "DLYNKTYBM",
  "title": "Сушилник за дрехи Black Aliante, разтегателен, стоманен, 20 м",
  "note": "Модел Mojave срещу Black Aliante. Провери снимките.",
  "group": "review",
  "sku": "186209"
 },
 "3560232684074": {
  "pnk": "DF3K483BM",
  "title": "Изкуствено бонсай в саксия, Atmosphera, 25 см, керамика, 26x20x24см",
  "note": "Провери коя страна е височината.",
  "group": "review",
  "sku": "196709"
 },
 "3560232746819": {
  "pnk": "DV0S483BM",
  "title": "Интерактивна дървена ракета играчка, Atmosphera, ESCAPE, 60x41,4см, за деца над 3 години, кафяв цвят",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "200422"
 },
 "3560232854279": {
  "pnk": "D1N6QCYBM",
  "title": "Табуретка мече гъба диаметър 27 см",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "203745"
 },
 "3560232995132": {
  "pnk": "D2VPTN2BM",
  "title": "Декоративна възглавница, Atmosphera, Алина, Принт с пеперуди и бродиран текст, Елегантни волани, Сваляща се калъфка с цип, Мек и приятен на допир материал, Романтичен и деликатен дизайн, Идеална за детска стая или спалня, 40x40 см, Многоцветна",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "205808"
 },
 "3560233830197": {
  "pnk": "DJ0MM77BM",
  "title": "Cos gunoi Jaune, alb, metalic, 3 litri, 17 x 25 cm",
  "note": "Свери модела и декорацията.",
  "group": "review",
  "sku": "174528I"
 },
 "3560237585123": {
  "pnk": "D9PK483BM",
  "title": "Плюшена играчка, жираф, Atmosphera, 100 см, кафяв, комплект",
  "note": "Провери дали са включени допълнителни играчки.",
  "group": "review",
  "sku": "174193"
 },
 "3560237586762": {
  "pnk": "DNFG19MBM",
  "title": "Поставка за тоалетна хартия 5five, Рафт за мобилен телефон, 59,2 см Черен",
  "note": "Антрацит срещу черно.",
  "group": "review",
  "sku": "174679B"
 },
 "3560238341681": {
  "pnk": "D9XJ2YMBM",
  "title": "Сушилник за дрехи 5five, стомана, 71х61х177 см",
  "note": "Потвърди, че моделът е Tower с 31 м площ за сушене.",
  "group": "review",
  "sku": "157386"
 },
 "3560238542842": {
  "pnk": "DG1BM8YBM",
  "title": "Ваза, прозрачна, 15 x 40",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "110295"
 },
 "3560238609163": {
  "pnk": "DGSPTN2BM",
  "title": "Възглавница за деца, Atmosphera, Scott, Мотив Куче с декоративни уши, Мека и текстурирана материя, Сваляща се калъфка, лесна за почистване, Идеална за почивка или игра, Весел и приятелски дизайн, Удобна, 40x40 см, Бежово/Кафяво",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "211011"
 },
 "3560238611265": {
  "pnk": "DSVPTN2BM",
  "title": "Детско огледало, Atmosphera, Beary, във формата на мече, мека и приятна на допир рамка, очарователна декорация за детска стая, създава топла и приветлива атмосфера, игрив дизайн, диаметър 33 см, светлокафяво",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "211047"
 },
 "3560238663622": {
  "pnk": "D4HZNSYBM",
  "title": "Дифузьор за ароматерапия Atmosphera Createur d'interieur Haly, жасмин, 100 мл",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "164938M"
 },
 "3560238974759": {
  "pnk": "DHJQ6Z3BM",
  "title": "Стойка за дрехи, Home, метал, сребро, 80x160см",
  "note": "Свери модела, бранда и двойната конструкция.",
  "group": "review",
  "sku": "138926"
 },
 "3560238983942": {
  "pnk": "DDXFDCMBM",
  "title": "Закачалка за дрехи Haga, дърво, черна, 62 x 62 x H173 см",
  "note": "Различна височина 178 срещу 173 см.",
  "group": "review",
  "sku": "138940A"
 },
 "3560231014339": {
  "pnk": "DQSPZJ3BM",
  "title": "Стенна закачалка Ziny Gray, MDF, 4 кукички, 45 x 6,5 x В 10 см",
  "note": "Дървесен и сребрист срещу сив.",
  "group": "review",
  "sku": "209386C"
 },
 "3560231056216": {
  "pnk": "DCBH7C3BM",
  "title": "Поставка за прибори Accacia, дърво, 26 x 35 x H 5 см",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "190264"
 },
 "3560231145231": {
  "pnk": "DCJMDN7BM",
  "title": "Масичка за кафе Atmosphera SORA, правоъгълна, метална, бежова, 33x24x50cm",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "213076A"
 },
 "3560232573392": {
  "pnk": "D104HFYBM",
  "title": "Детска палатка Atmosphera, иглу/уигуам, синя, 120x120x160 см",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "174246A"
 },
 "3560232699214": {
  "pnk": "D09GCGYBM",
  "title": "Покривка за легло OLLIS от полиестер, 180 x 230 см",
  "note": "Провери дали покривката е точно този плед в теракота.",
  "group": "review",
  "sku": "156048I"
 },
 "3560232847301": {
  "pnk": "DW5YWJ3BM",
  "title": "Кошче за боклук Come 5л, 5FIVE SIMPLY SMART, бежово, 18.5x25.3см",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "200161A"
 },
 "3560232856075": {
  "pnk": "DCWLYN3BM",
  "title": "Комплект тоалетка",
  "note": "Сравни състава на комплекта и модела.",
  "group": "review",
  "sku": "203771"
 },
 "3560232998690": {
  "pnk": "DSN06Z2BM",
  "title": "Закачалка за стена за деца, Atmosphera, Scott, във формата на кученце с практични кукички, подпомага независимостта на малките за организиране на дрехи и раници, здрава и издръжлива конструкция с декоративен дизайн, кафява",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "205853"
 },
 "3560233006950": {
  "pnk": "DMQT2N7BM",
  "title": "Табуретка 5five Simply Smart, кафява, 76x38x38cm",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "205555"
 },
 "3560234473881": {
  "pnk": "D3NR11BBM",
  "title": "Кухненски часовник Atmosphera Créateur d'intérieur, Диаметър 38 см",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "148460"
 },
 "3560237550336": {
  "pnk": "DHD9483BM",
  "title": "Подова подложка за деца, Atmosphera, 60x120см, синя, 9,5см дебелина",
  "note": "Тюркоаз срещу синьо.",
  "group": "review",
  "sku": "178566Q"
 },
 "3560238324554": {
  "pnk": "DNSPMYMBM",
  "title": "Кошче за боклук 5FIVE, С педал, 5 литра, Черен",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "160848J"
 },
 "3560238610060": {
  "pnk": "DXBT183BM",
  "title": "Кутия за съхранение на играчки, Atmosphera, розова, MDF, 61x44.2x28.5 см, крака от бор",
  "note": "Свери дизайн Цвете и размерите на скрина.",
  "group": "review",
  "sku": "205878C"
 },
 "3560238611524": {
  "pnk": "DMXPXN2BM",
  "title": "Детска нощна лампа, Atmosphera, Starry, Модел Звездички и Луна, Топла и дифузна светлина за спокоен сън, Идеална за нощно шкафче или скрин, Създава магическа атмосфера в стаята, Весел и безопасен дизайн, Височина 27 см, Розов",
  "note": "Starry е и име на серията на розовата лампа с форма на гъба, 27 см. Провери снимката.",
  "group": "candidate",
  "sku": "211060"
 },
 "3560231013530": {
  "pnk": "DFMDG22BM",
  "title": "Лампа LITO, 20x24,5 см, бяла, метал",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "210363B"
 },
 "3560231046781": {
  "pnk": "D6BBC27BM",
  "title": "Тесен модулен шкаф 5five Simply Smart LOA, 3 чекмеджета, MDF с дъбов фурнир, бежово/бяло, 40 x 18 x 80 см",
  "note": "Eat Up срещу LOA. Потвърди модела и цветовете.",
  "group": "review",
  "sku": "212814"
 },
 "3560231098858": {
  "pnk": "DYJWM72BM",
  "title": "Настолна лампа Atmosphera LITO, черна, 20x24,5 см",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "210363A"
 },
 "3560231105891": {
  "pnk": "DQ341Z3BM",
  "title": "Двоен сгъваем стол Atmosphera Arum от кадифена материя, 76x38x38 см, тъмносин",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "207382B"
 },
 "3560231625047": {
  "pnk": "DMDL483BM",
  "title": "Рафт за играчки, Atmosphera, 4 отделения, метал, 34x32x140см",
  "note": "Свери материала и точния размер на кулата.",
  "group": "review",
  "sku": "188277"
 },
 "3560232618215": {
  "pnk": "D81J6Y7BM",
  "title": "Универсален рафт 5five Simple Smart, MDF, кремав, 3 рафта, 40x15x75 см, с колела",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "174762O"
 },
 "3560232690099": {
  "pnk": "DL0SXFYBM",
  "title": "Голямо кръгло огледало ALICE, Ø 100 см - черно",
  "note": "Диаметър 110 срещу 100 см.",
  "group": "review",
  "sku": "195233A"
 },
 "3560232704543": {
  "pnk": "DXJPT9YBM",
  "title": "Нощно шкафче ABANA, 2 чекмеджета, 40 x 40 x 56 см",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "193544"
 },
 "3560232709395": {
  "pnk": "DBFNRFYBM",
  "title": "Табуретка, 5five Simply Smart, Бамбук, Място за съхранение, Максимум 80 кг, 46 x 39,5 см, Черен",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "174605A"
 },
 "3560237546476": {
  "pnk": "DMJFYVYBM",
  "title": "Нощно шкафче JTI, модерен дизайн, МДФ и борово дърво, сиво, 34,5x32x47 см",
  "note": "Бежово срещу сиво, различно име на модела.",
  "group": "review",
  "sku": "173677"
 },
 "3560238652435": {
  "pnk": "DK492VYBM",
  "title": "Холна маса с часовник и рафт MECA, Ø 49 см, метал",
  "note": "Свери диаметъра 50 срещу 49 см и часовника.",
  "group": "review",
  "sku": "157207"
 },
 "3560238672020": {
  "pnk": "DR2Z1XMBM",
  "title": "5 ПЕТ стол, бамбук, 43x43x46 cm",
  "note": "Провери по снимка за две стъпала. Заглавието в eMAG е стол.",
  "group": "review",
  "sku": "164582"
 },
 "3560239679103": {
  "pnk": "DVJJC8MBM",
  "title": "Бял рафт с 4 ПДЧ отделения 67,5х32х67,5см 5Five",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "138908C"
 },
 "3560239720386": {
  "pnk": "DXBHDN7BM",
  "title": "Долен шкаф за баня Five, бежов, 33x28x80 см, от бамбук и MDF, устойчив на влага",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "160815"
 },
 "3560239720393": {
  "pnk": "D7MK2N7BM",
  "title": "Долен шкаф за баня, 5five Simple Smart, естествен дъб, 52x20x59cm",
  "note": "Стенен бамбуков срещу долен шкаф в цвят дъб.",
  "group": "review",
  "sku": "160816"
 },
 "8430852831811": {
  "pnk": "DSV2B3YBM",
  "title": "Ароматна свещ Acorde, Green Tea, в стъклена чаша, 30 часа",
  "note": "Потвърди аромат зелен чай, 30 часа.",
  "group": "review",
  "sku": ""
 },
 "8435476257948": {
  "pnk": "D5NGNW3BM",
  "title": "Комплект за вечеря Mediterranea от 12 части чинии за вечеря IRYS",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": ""
 },
 "3560231013585": {
  "pnk": "DQQTFT2BM",
  "title": "Лампа гъба LITO, Atmosphera, метал, 24,5 см, многоцветна",
  "note": "Теракота срещу многоцветна лампа.",
  "group": "review",
  "sku": "210363F"
 },
 "3560231022853": {
  "pnk": "DBPMY72BM",
  "title": "Лампа LOTTA, 2в1, кремава, 23x20 см, оригинален дизайн",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "210395A"
 },
 "3560231132002": {
  "pnk": "DNVTDN7BM",
  "title": "Метална масичка за кафе Atmosphera TOTEM PALOMBA кръгла, безова, 31x31x42 см",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "213058A"
 },
 "3560231651275": {
  "pnk": "DFNHK1MBM",
  "title": "Етажерка Linha, бамбуково дърво, 45.3 x 22 x 80 см",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "189605"
 },
 "3560231660567": {
  "pnk": "DR8V663BM",
  "title": "Изкуствено растение АЛОЕ в кошница, 37 см",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "189119"
 },
 "3560232690136": {
  "pnk": "DFVM7XYBM",
  "title": "Голямо кръгло огледало ALICE, Ø 100 см",
  "note": "Диаметър 110 срещу 100 см. Свери и златистия цвят.",
  "group": "review",
  "sku": "195233B"
 },
 "3560232761935": {
  "pnk": "D4L07N7BM",
  "title": "Метална масичка за кафе Atmosphera Jaya, кръгла, жълта, 38x38cm, височина 43cm",
  "note": "Охра срещу жълто. Свери нюанса.",
  "group": "review",
  "sku": "197799A"
 },
 "3560232825965": {
  "pnk": "DZ3YQWYBM",
  "title": "Рафт за баня, 5five Simply Smart, Sicel, Свободностоящ, Гланцов, Бамбук, 97x40x30 см, 15,2 кг, Бежов",
  "note": "Потвърди четирите чекмеджета и размерите.",
  "group": "review",
  "sku": "200135"
 },
 "3560232997334": {
  "pnk": "D5NR1B3BM",
  "title": "Огледало с розова рамка с волан AYNA, 30 x 60 см",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "205864"
 },
 "3560233524362": {
  "pnk": "DG3G393BM",
  "title": "Холна маса Tanae, Atmosphera, естествен ратан, ръчно изработена, идеална за хол, спалня, бохо декор, скандинавски стил, 70 см, удобна",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "206018"
 },
 "3560233530554": {
  "pnk": "DWTPT83BM",
  "title": "Ъглова отворена библиотека KORD, 4 нива, 34 × 34 × 110 см",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "193641"
 },
 "3560233559715": {
  "pnk": "DVFF483BM",
  "title": "Настолна лампа YULIA, Atmosphera, черна керамика, 40x20см, E27, модерен дизайн",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "205966"
 },
 "3560233830234": {
  "pnk": "DYZ7QVMBM",
  "title": "Кошче за боклук Jaune Black, металик, 3 литра, 17х25 см",
  "note": "Провери модела и декорацията.",
  "group": "review",
  "sku": "174528J"
 },
 "3560238610961": {
  "pnk": "DBDM0F3BM",
  "title": "Малка лавица за играчки BAKO, 43 x 30 x 54,5 см",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": "211036"
 },
 "3560238983690": {
  "pnk": "DF76JVBBM",
  "title": "Рафт на колелца INSTANT D'O, Бамбук, Бял",
  "note": "Natureo срещу Instant D'O. Свери снимките.",
  "group": "review",
  "sku": "140853"
 },
 "4006160638752": {
  "pnk": "DNJDDKMBM",
  "title": "Кухненски робот Clatronic KM 3711, 1100 W, 5 l, 220-240 V, розов",
  "note": "Изисква се достъп до категория Кухненски роботи преди добавяне на оферта.",
  "group": "access",
  "sku": ""
 },
 "5025155028100": {
  "pnk": "DZDGWLBBM",
  "title": "Прахосмукачка без торба Dyson Big Ball Parquet-2, 600 W, 1.5 л, Сива/Лилава",
  "note": "Баркодът и основните данни съвпадат. Свери снимката и условията на офертата.",
  "group": "candidate",
  "sku": ""
 },
 "8430852798817": {
  "pnk": "D4MMMCYBM",
  "title": "Декоративна възглавница Giftdecor, с пон пон, 45х45см",
  "note": "Сет от 3 срещу една възглавница. Потвърди броя.",
  "group": "review",
  "sku": ""
 }
};
function Catalog({start,disabled}:{start:(selection:Selection)=>void;disabled:boolean}){
 const [filter,choose]=useState(''),[search,query]=useState('');
 const [data,set]=useState<CatalogData|null>(null);
 const [page,go]=useState(0);
 const [revision,retry]=useState(0);
 function turn(n:number){choose("");query("");set(null);go(n)}
 useEffect(()=>{
 let closed=false,timer:ReturnType<typeof setTimeout>;
 async function refresh(){
 try{
 const r=await fetch("/api/feeds/emag/batch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"catalog",page})});
 if(!r.ok)throw Error();
 const x:CatalogData=await r.json();
 if(closed)return;
 set(x);
 if(x.phase==="running")timer=setTimeout(refresh,12000);
 }catch{if(!closed)set({page,phase:"failed",scanned:0,rows:[]})}
 }
 void refresh();return ()=>{closed=true;clearTimeout(timer)}
 },[page,revision]);
 if(!data||data.phase==="running")return <p>Проверка на Shopify · {data?.scanned||0} проверени варианта {data?.toCheck?<> · Сверени EAN в eMAG · {data.checked} / {data.toCheck}</>:null}</p>;
 if(data.phase!=="done")return <p>Проверката е прекъсната. Няма подадени данни от нея. <button className="btn" onClick={()=>{set(null);retry(n=>n+1)}}>Провери отново</button></p>;
 const pending=data.rows.filter(x=>x.match==="new"&&(x.check==="ok"||x.check==="deferred"));
 const visible=data.rows.filter(x=>(filter.startsWith("review:")?data.lookup==="verified"&&x.match==="hold"&&reviewed[x.ean]?.group===filter.slice(7):filter.startsWith("schema:")?x.check==="schema"&&x.emag===filter.slice(7):filter.startsWith("match:")?data.lookup==="verified"&&x.match===filter.slice(6):filter==="variants"?!!x.option&&x.check==="ok":!filter||(x.check||"missing")===filter)&&[x.ean,reviewed[x.ean]?.pnk,reviewed[x.ean]?.sku,reviewed[x.ean]?.title,x.title,x.option,x.category,x.emag,categoryLabels[x.emag||""]].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
 const ready=visible.filter(x=>x.match==="new"&&(x.check==="ok"||x.check==="deferred"));
 const pilot=ready.find(x=>x.qty===0&&x.check==="ok")||ready.find(x=>x.qty===0);
 const prepare=(codes:string[])=>start({codes,page,finish:data.finished});
 const reasons:Record<string,string>={deferred:"Чернова за допълване",access:"Без достъп до категорията",schema:"Липсва схема eMAG",attributes:"Непълни характеристики",ok:"Проверен",missing:"За категоризация",option:"Опция",photo:"Снимка за варианта",changed:"Променен в Shopify",identity:"Идентификатор",commercial:"Цена или наличност",content:"Снимки или описание",dimensions:"Размери",capacity:"Капацитет",assortment:"Асортимент",product:"Статус на продукта",part:"Формат на кода",sku:"Липсва SKU",category:"Марка или категория",longTitle:"Дълго име"};
 const missingSchemas=new Map<string,number>();
 for(const x of data.rows)if(x.check==="schema"&&x.emag)missingSchemas.set(x.emag,(missingSchemas.get(x.emag)||0)+1);
 const keys=Array.from(new Set(data.rows.map(x=>x.check||"missing")));
 return <details><summary>Каталог Shopify · {data.scanned} проверени · {data.remaining} за обработка</summary>
 <p>{when((data.finished||0)*1000)} · Уникални EAN с наличност или разрешена поръчка при изчерпване · {data.total} · Вече известни или запазени · {data.excluded} · Невалиден EAN · {data.issues?.invalid||0} · Дублиран EAN · {data.issues?.ambiguous||0}</p>
 <p>Остават {data.remaining} продукта, от които {data.backorders} по поръчка. {data.lookup==="verified"&&<>Нови в eMAG · {data.newCount} · Съществуващи без оферта · {data.attachCount} · За проверка · {data.holdCount}</>}</p>
 {data.lookup==="verified"&&data.categoryCounts&&<details>
 <summary>Нови продукти по категории · {(data.newCount||0)-(data.categoryCounts.missing||0)} със свързана категория · {data.categoryCounts.missing||0} за категоризация</summary>
 <p>Брой преди проверката за цена, снимки, вариант и характеристики на всяка страница.</p>
 {Object.entries(data.categoryCounts).sort((a,b)=>b[1]-a[1]).map(([id,count])=><div key={id}>{id==="missing"?"Без категория":id+" · "+categoryLabels[id]} · {count}</div>)}
 </details>}
 {data.summary&&data.summary.length>1&&<label>Преглед на страница <select aria-label="Страница в каталога" value={page} onChange={e=>turn(Number(e.target.value))}>
 {data.summary.map((group,i)=><option key={i} value={i}>{i+1} · {group.fresh} нови с категория · {group.attach} без оферта</option>)}
 </select></label>}
 <p>Обработка за наличните · 1 ден. При Continue selling · 10 дни и 3 бр. само при потвърден срок за предаване. Без потвърждение черновата остава с 0 бр. Срокът важи след свързване на handling_time в eMAG.</p>
 <div><button className="btn" disabled={page===0} onClick={()=>turn(page-1)}>Предишна</button> Страница {page+1} от {data.pages||1} <button className="btn" disabled={page+1>=(data.pages||1)} onClick={()=>turn(page+1)}>Следваща</button></div>
 <p>На тази страница · {data.lookup==="verified"?"Сверено с eMAG":data.lookup==="failed"?"Неуспешна връзка с eMAG API":"Очаква настройка на eMAG API"} · Свързани категории · {data.rows.filter(x=>x.supported).length} · Преминали проверките в Hub · {data.rows.filter(x=>x.check==="ok").length} · Нови продукти · {data.lookup==="verified"?data.rows.filter(x=>x.match==="new").length:"неизвестно"} · Нови за импорт като чернови · {data.lookup==="verified"?pending.length:"неизвестно"} · От тях за допълване или сверка · {data.lookup==="verified"?pending.filter(x=>x.check==="deferred").length:"неизвестно"} · За добавяне на оферта · {data.lookup==="verified"?data.rows.filter(x=>x.match==="attach").length:"неизвестно"}</p>
 {data.schemas&&<details><summary>Допустими стойности по категории в eMAG</summary>
 {Object.entries(data.schemas).filter(([id])=>data.rows.some(x=>x.emag===id)).map(([id,s])=><details key={id}><summary>{id} · {categoryLabels[id]}</summary>
 {s.fields.map(f=><p key={f.id}>{f.id} · {f.name} {f.values.join(" | ")||"Няма списък"}</p>)}</details>)}</details>}
 {missingSchemas.size>0&&<details><summary>Липсващи схеми по категории ({missingSchemas.size})</summary>
 <p>Изберете категория, за да видите засегнатите варианти.</p>
 {Array.from(missingSchemas).sort((a,b)=>b[1]-a[1]).map(([id,count])=><button type="button" className="btn" key={id} onClick={()=>{choose("schema:"+id);query("")}}>{id} · {categoryLabels[id]} ({count})</button>)}</details>}
 {data.lookup==="verified"&&ready.length>0&&<>
 {pilot&&<button className="btn" disabled={disabled} onClick={()=>prepare([pilot.ean])}>Проба с {pilot.units} бр. · {pilot.ean}</button>}
 <button className="btn" disabled={disabled} onClick={()=>prepare(ready.map(x=>x.ean))}>Подготви показаните допустими чернови ({ready.length})</button></>}
 <div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap",marginBlock:12}}>
 <input aria-label="Търсене в каталога" placeholder="Търси на тази страница" value={search} onChange={e=>query(e.target.value)}/>
 <select aria-label="Резултат от проверката" value={filter} onChange={e=>choose(e.target.value)}><option value="">Всички</option>{filter.startsWith("schema:")&&<option value={filter}>Липсва схема · {categoryLabels[filter.slice(7)]}</option>}{data.lookup==="verified"&&<><option value="match:new">Нови продукти</option><option value="match:attach">Съществуващи без оферта</option><option value="match:hold">За ръчна проверка в eMAG</option>{Object.entries(reviewLabels).map(([k,label])=><option key={k} value={"review:"+k}>{label} ({data.rows.filter(x=>x.match==="hold"&&reviewed[x.ean]?.group===k).length})</option>)}</>}<option value="variants">Проверени варианти ({data.rows.filter(x=>x.option&&x.check==="ok").length})</option>{keys.map(k=><option key={k} value={k}>{reasons[k]||k} ({data.rows.filter(x=>(x.check||"missing")===k).length})</option>)}</select>
 <button className="btn" disabled={!visible.length} onClick={()=>exportDetails(visible.map(x=>({...x,category:x.emag||"",error:x.check})))}>Характеристики на показаните · JSON</button>
 <span>{visible.length} от {data.rows.length} · {new Set(data.rows.map(x=>x.emag).filter(Boolean)).size} категории с продукти</span></div>
 <div style={{maxHeight:420,overflow:"auto"}}><table><thead><tr><th>EAN</th><th>Продукт</th><th>BG / eMAG бр.</th><th>Shopify</th><th>Категория eMAG</th><th>Hub</th><th>Каталог eMAG</th></tr></thead><tbody>{visible.map(x=><tr key={x.ean}><td>{x.ean}</td><td>{x.title}{x.option&&<strong> · {x.option}</strong>}{x.emagGross&&<div>eMAG · {(x.emagGross/100).toFixed(2)} € с ДДС · минимум 30% марж преди комисиона</div>}</td><td>{x.qty} / {x.units??"—"}</td><td>{x.category.split(" > ").pop()}</td><td>{x.emag?x.emag+" · "+categoryLabels[x.emag]:"—"}</td><td><Fields spec={x.details}/>{reasons[x.check||"missing"]||x.check}</td><td>{x.match==="attach"?"Оферта "+x.pnk:x.match==="hold"?(reviewed[x.ean]?<details><summary>{reviewLabels[reviewed[x.ean].group]} · {reviewed[x.ean].pnk}</summary><p>Сверено по EAN на 30.12.2026 г. {reviewed[x.ean].sku}</p>{reviewed[x.ean].title}<p>{reviewed[x.ean].note}</p></details>:"Проверка"):x.match==="new"?(x.supported?"Нов":"Без връзка с категория"):"За сверка"}</td></tr>)}</tbody></table></div></details>
}
function FeedReport(){
 const [lines,set]=useState<string[]>([]),[busy,toggle]=useState(false);
 async function open(file?:File){
  if(!file)return;
  toggle(true);set([]);
  try{
   if(file.size>5000000||!file.name.toLowerCase().endsWith(".xlsx"))throw Error();
   const XLSX=await import("xlsx");
   const book=XLSX.read(await file.arrayBuffer(),{type:"array",sheetRows:60,cellHTML:false,cellFormula:false});
   const result:string[]=[];
   for(const name of book.SheetNames.slice(0,5)){
    const sheet=book.Sheets[name];
    const rows=XLSX.utils.sheet_to_json<string[]>(sheet,{header:1,raw:false,blankrows:false});
    result.push(name+" · "+rows.length+" видими реда");
    for(const row of rows.slice(0,35)){
     result.push(row.filter(Boolean).slice(0,15).map(s=>String(s).replace(/https?:\S+/gi,"[URL]").slice(0,420)).join(" · "));
    }
   }
   set(result);
  }catch{set(["Отчетът не може да се прочете."])}finally{toggle(false)}
 }
 return <details><summary>Диагностика на импорт от eMAG</summary>
 <p>Показва първите 35 реда на всеки от първите 5 листа. Обработката е локална в браузъра. Файлът не се изпраща и не променя фийда.</p>
 <label>Отчет от „Детайли“ <input aria-label="Отчет от Детайли" type="file" accept=".xlsx" disabled={busy} onChange={e=>void open(e.target.files?.[0])}/></label>
 <div style={{maxHeight:320,overflow:"auto",overflowWrap:"anywhere"}}>{lines.map((l,i)=><p key={i}>{l}</p>)}</div></details>
}
function NewBatch(){
 type B=import("@/lib/emag/ListingRules").Approval;
 type Entry={details?:Spec;ean:string;b?:B;capacity?:string;error?:string};
 const [list,change]=useState(""),[entries,update]=useState<Entry[]>([]),[busy,toggle]=useState(false),[confirmed,check]=useState(false),[note,show]=useState("");
 const [next,setNext]=useState(0);
 const [attempt,stamp]=useState("");
 const [active,mark]=useState<{created:number;until:number;ids:string[];holdAfter?:number|null;partial865263?:boolean;partialAfter?:number|null}|null>(null);
 const url="/api/feeds/emag/batch";
 const status=(q:{count:number;until:number})=>q.until>Date.now()?q.count+" продукта · XML до "+new Date(q.until).toLocaleString("bg-BG",{timeZone:"Europe/Sofia"}):q.until?"XML е изтекъл. Проверете в eMAG дали е приет, преди да приключите партидата.":"Няма активна партида.";
 useEffect(()=>{fetch(url,{cache:"no-store"}).then(x=>x.json()).then(x=>{show(status(x));setNext(x.next||0);if(x.until>0){mark(x);stamp(x.attempt?.time>=x.created&&x.attempt.ids?.join()===x.ids.join()?"Последно генериране на XML за тази партида · "+when(x.attempt.time):"Още няма генериран XML за тази партида.")}}).catch(()=>show("Проверете връзката."))},[]);
 async function submit(action:string,prices?:unknown,selection?:Selection):Promise<void>{
 toggle(true);show("");
 try{
 const codes=list.trim().split(/[\s,;]+/);
 const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,positive:selection?.positive,receipt:selection?.receipt,drafts:selection?.drafts,key:selection?.key,codes:selection?.codes??codes,page:selection?.page,finish:selection?.finish??active?.created,approved:prices??entries.map(x=>x.b)})});
 const q=await r.json();if(!r.ok)throw Error(q.error||"Грешка");
 if(action==="partial865263"&&q.partialArchived===865263){
  mark(null);stamp("");setNext(q.next);change("");update([]);
  show("№865263 е архивирана като частична. 3 чернови и 7 отказани реда. Всички резервации са запазени.");
  return;
 }
 if(action==="hold219"&&q.held===219){
  mark(null);stamp("");setNext(q.next);change("");update([]);
  show("219 реда са архивирани за проверка. Няма отбелязан успешен импорт. Всички резервации са запазени.");
  return;
 }
 if(action==="retryRejected"&&q.changes){
  if(prices)throw Error("Междувременно цените се промениха. Проверете отново.");
  const lines=q.changes.map((v:{sku:string;from:number;to:number})=>v.sku+" · "+(v.from/100).toFixed(2)+" → "+(v.to/100).toFixed(2)+" €").join("\n");
  if(window.confirm("Повторно подаване по текущите цени в Shopify с ДДС?\n"+lines))await submit(action,q.changes);
  else show("Повторението е отменено.");
  return;
 }
 if(action==="preview")update(q.entries);else {update([]);change("");show(status(q));if(action==="retryRejected"){mark(q);stamp("Още няма генериран XML за тази партида.")}else if(action==="finish"){setNext(q.next);mark(null);}else void fetch(url,{cache:"no-store"}).then(y=>y.json()).then(mark)}
 }catch(e){update([]);show(e instanceof Error?e.message:"Проверете данните")}finally{toggle(false);check(false)}
 }
 return <details className="card"><summary>Нови продукти · eMAG №1752</summary>
 <p>Проверка по EAN на групи от 40. Правила за {Object.keys(categoryLabels).length} категории в eMAG.bg. Вариантите се проверяват със собствена снимка и опция. Проверете в общия каталог за съществуващ продукт преди включване. XML е достъпен 4 часа. Импортът се стартира от eMAG.</p>
 <p>eMAG изисква 240 минути между обработките на фийд №1752. {next>Date.now()&&<>Следващ възможен старт след {when(next)}</>}</p>
 {active&&attempt&&<p>{attempt}</p>}<FeedReport/>
 <p>Масовият импорт №1752 включва и чернови с непълни характеристики, размери за сверка или изрично обозначен асортимент. След импорта попълнете липсващите полета и проверете GPSR преди публикуване.</p>
 {active&&<DraftReview key={active.created} created={active.created}/>}
 {!active&&<ReviewSeven/>}
 <Staging locked={!!active||busy} start={selection=>void submit("staged",undefined,selection)}/>
 <Catalog disabled={!!active||busy} key={active?.created||0} start={selection=>void submit("auto",undefined,selection)}/>
 {active?.partial865263&&<div>
 <p>№865263 · Частичен импорт. 3 чернови и 7 отказани реда с грешка 100118. Всички 10 продукта остават резервирани.</p>
 <p>Генериран XML на 01.01.2027 г. в 22:03:17 ч. · Отчет items_file_01-01-2027-23-19-10.xlsx</p>
 {active.partialAfter==null?<p>Данните или последното изтегляне са променени. Проверете историята в eMAG.</p>:<>
 <p>Архивиране след {when(active.partialAfter)}. Опреснете страницата след този час.</p>
 <button type="button" className="btn" disabled={busy||Date.now()<active.partialAfter} onClick={()=>{
  if(window.confirm("Проверих частичния импорт №865263 и спрях повторението му. Да архивирам 3 чернови и 7 отказани реда без повторно подаване и със запазени резервации?"))void submit("partial865263","1752-PARTIAL-865263-3-7")
 }}>Архивирай №865263 като частична (3/7)</button>
 </>}
 </div>}
 {active?.holdAfter!=null&&<div>
 <p>219 свещи от 01.01.2027 г. могат да се отделят за проверка след {when(active.holdAfter)}. Опреснете страницата след този час.</p>
 <button type="button" className="btn" disabled={busy||Date.now()<active.holdAfter} onClick={()=>{
  if(window.confirm("Проверих историята на №1752 за 01.01.2027 г., 14:25 ч. Няма потвърден успешен импорт и повторението е спряно. Да архивирам 219-те свещи за проверка, като запазя резервациите им и освободя фийда за друга партида? Това няма да ги отбележи като приети или да ги подаде отново."))void submit("hold219","1752-HOLD-219-20270101")
 }}>Отдели 219 свещи за проверка</button>
 </div>}
 {active&&!active.partial865263&&active.until<=Date.now()&&<button className="btn" disabled={busy} onClick={()=>{
  if(window.confirm("Проверих отчета на eMAG за тази партида. Всички продукти са отхвърлени и няма приети редове. Да проверя отново същите продукти и да отворя XML за 4 часа? След това сверете категориите преди нов импорт."))void submit("retryRejected")
 }}>Повтори изцяло отказана партида</button>}
 {active&&<div>№ {active.ids?.join(", ")} <button className="btn" disabled={busy||active.partial865263} onClick={()=>{if(window.confirm("Проверих успешния импорт в eMAG и спрях повторението на графика. Да приключа партидата?"))void submit("finish")}}>Приключи внесена партида</button></div>}
 <textarea aria-label="EAN за нови продукти" value={list} disabled={busy} onChange={e=>{change(e.target.value);update([]);check(false)}}/>
 <button className="btn" disabled={!list.trim()||busy} onClick={()=>submit("preview")}>Преглед на партидата</button>
 <p role="status">{note}</p>
 {entries.map(x=><div key={x.ean}><Fields spec={x.details}/>{x.ean} · {x.b?x.b.phrase+(x.b.option?", "+x.b.option:"")+" · "+x.capacity+" · категория "+x.b.category+" · "+(x.b.gross/100).toFixed(2)+" € · "+x.b.units+" бр. · №"+x.b.id:"Спрян · "+x.error}</div>)}
 {entries.length>0&&entries.every(x=>x.b)&&<><label><input type="checkbox" checked={confirmed} onChange={e=>check(e.target.checked)}/> Проверих баркодовете в eMAG и категорията. След импорта проверявам характеристиките и GPSR преди публикуване.</label><button className="btn" disabled={!confirmed||busy} onClick={()=>submit("queue")}>Подготви XML за eMAG</button></>}
 </details>
}
export default function Control(){
 const [additions,addRows]=useState("");
 const [proof,writeProof]=useState("");
 const [info,setInfo]=useState<{dispatch?:{ean:string;sku:string;until:number}[];audit?:Audit;enabled:number;last?:{time:number;count:number;skipped:number;held?:Decision[];expired?:boolean;scopeTime?:number;rows:Decision[]}}>({enabled:0});
 const [err,error]=useState(""),[busy,set]=useState(false),[filter,f]=useState(""),[q,search]=useState(""),[show,last]=useState(false);
 const [manual,paste]=useState(""),[file,choose]=useState<File|null>(null);
 async function reload(){const r=await fetch(path,{cache:"no-store"});if(!r.ok)throw Error("Проблем при зареждане");setInfo(await r.json())}
 useEffect(()=>{void reload().catch(e=>error(e.message))},[]);
 const a=info.audit,rows=(show?info.last?.rows:a?.rows)||[],counts=new Map<string,number>();
 for(const r of rows)counts.set(r.reason,(counts.get(r.reason)||0)+1);
 const selected=rows.filter(r=>(!filter||r.reason===filter)&&[r.id,r.pnk,r.title,r.ean].join(" ").toLowerCase().includes(q.toLowerCase()));
 const zero=rows.filter(r=>r.target===0).length,active=rows.filter(r=>Number(r.target)>0).length;
 async function send(action:string,kind=""){
  set(true);error("");
  try{
   const data=new FormData();data.set("action",action);data.set("kind",kind);data.set("time",String(a?.time));
   if(action==="dispatch"){
    if(!window.confirm("Потвърждавам, че за всеки посочен вариант можем да предадем 3 бр. до 10 дни. Да заменя целия списък?"))return;
    data.set("proof",proof);data.set("previous",JSON.stringify(info.dispatch??[]));
   }
   if(action==="append"){
    if(!window.confirm("Потвърждавам новите оферти в eMAG, цените и срока. Да ги добавя към синхронизацията?"))return;
    data.set("count",String(info.enabled));data.set("additions",additions);
   }
   if(action==="audit"){if(file)data.set("file",file);else if(manual.trim())data.set("manual",manual.trim())}
   const r=await fetch(path,{method:"POST",body:data}),x=await r.json();if(!r.ok)throw Error(x.error);
   if(action==="append")addRows("");
   await reload();last(false);f("");search("")
  }catch(e){error(e instanceof Error?e.message:"Неуспешна заявка")}finally{set(false)}
 }
 return <div className="card stack" style={{marginTop:18}}>
 <h2>eMAG BG · контрол на цени и наличности</h2>
 <details><summary>Предаване на куриер до 10 дни · {info.dispatch?.filter(x=>x.until>Date.now()).length||0} потвърдени варианта</summary>
 <p>Само за разрешени поръчки без наличност. Потвърдете по EAN и точен Shopify SKU възможността за 3 броя. Последното поле е край на валидността на потвърждението с часова зона. Списъкът се заменя изцяло. За съществуващи оферти е нужна и настройка 10 дни в eMAG, проверена чрез нов експорт. След промяна повторете сверката.</p>
 <button className="btn" onClick={()=>writeProof(JSON.stringify((info.dispatch??[]).filter(x=>x.until>Date.now()).map(x=>[x.ean,x.sku,new Date(x.until).toISOString()])))}>Зареди валидните потвърждения</button>
 <textarea aria-label="Потвърдени срокове" placeholder={'[["EAN","SKU","YYYY-MM-DDTHH:mm+02:00"]]'} value={proof} onChange={e=>writeProof(e.target.value)}/>
 <button className="btn" disabled={busy||!proof.trim()} onClick={()=>send("dispatch")}>Запази потвърдените срокове</button></details>
 <NewBatch/>
 <p><strong>№2566 · Oya</strong> · Задържана с 0 бр. в eMAG.bg до поправка на цвета. Баркод 3560232574474 е син в Shopify и е обявен като оранжев в eMAG. Старите отчети показват стойностите към момента на проверката.</p>
 <p>В основния списък има {info.enabled} оферти. Графикът се управлява в eMAG. След 7 дни се запазва синхронизацията на количества при непроменена цена. За промяна на цена или възстановяване на нулирана оферта е нужна нова сверка. Фийд №1751 обновява само съществуващи оферти. Onyx №3483 е потвърден отделно и е добавен към първоначалната група до следващата сверка.</p>
 {info.last&&<p>Последно подаден XML · {when(info.last.time)} · {info.last.count} реда · {info.last.skipped} пропуснати. <a href="https://marketplace.emag.bg/feed/history/1751" target="_blank" rel="noopener noreferrer">Проверете приемането в eMAG</a>. Проверката на XML също се отчита като подаване.</p>}
 {info.last?.scopeTime&&<p>Последно подаване по списък от {when(info.last.scopeTime)} · {info.last.expired?"ограничен режим":"стандартен режим"}</p>}
 {info.last?.held?.length ? <details><summary>Пропуснати оферти при последното подаване ({info.last.held.length})</summary>
 <div style={{overflow:"auto",maxHeight:320}}><table><thead><tr>{["№","EAN","Продукт","Причина","BG бр.","Shopify €","Нетна цел","Мин.","Макс."].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{info.last.held.map(r=><tr key={r.id}>{[r.id,r.ean,r.title,r.reason,r.qty,fmt(r.gross),fmt(r.net),fmt(r.min),fmt(r.max)].map((x,i)=><td key={i}>{x??"—"}</td>)}</tr>)}</tbody></table></div></details>:null}
 <label>Експорт от eMAG до 4 часа · XLSX с цени, лимити и наличности <input type="file" accept=".xlsx" onChange={e=>choose(e.target.files?.[0]||null)}/></label>
 <details><summary>Добавяне на нови потвърдени оферти към №1751</summary>
 <p>Само за току-що записани активни 3P оферти в EUR при 20% ДДС, положителна местна наличност, без други активни продавачи, 1 ден обработка и Shopify +25%. Съществуващите записи и срокът за цените се запазват.</p>
 <p>JSON масив от редове с текстови полета в ред ID, EAN, PNK, код в eMAG, ID на вариант в Shopify, бройки, нетна цена, минимум, максимум, комисиона в проценти. Потвърдете EAN, модел и склад в двете системи преди запис.</p>
 <textarea aria-label="Нови проверени оферти" value={additions} onChange={e=>addRows(e.target.value)}/>
 <button className="btn" disabled={busy||!additions.trim()||!info.enabled} onClick={()=>send("append")}>Добави след сверка с Shopify</button></details>
 <details><summary>Ръчна сверка на проверени оферти</summary><p>Пълният експорт XLSX служи и за проверка на новите идентификатори. За прехвърляне на целия експорт се поддържа и формат emag-bg-offers-v1. След 15-те полета може да се добавят срок в дни, проверена позиция 1/1 или друга, комисиона и време на проверката в милисекунди. При кампания не въвеждайте позиция за автоматична надценка. За ръчна проверка по текущия регистър използвайте JSON масив от редове [ID, EAN, PNK, бройки, нетна цена, минимум, максимум, основна цена, комисиона %, позиция]. Въведете само активни оферти 3P с 20% ДДС в EUR. Файлът има предимство.</p><textarea aria-label="Проверени оферти" style={{width:"100%"}} value={manual} onChange={e=>paste(e.target.value)}/></details>
 <div><button className="btn primary" disabled={busy} onClick={()=>send("audit")}>{busy?"Проверявам…":file||manual?"Свери с Shopify":"Прочети Shopify без импорт"}</button> <button className="btn" disabled={busy} onClick={()=>reload().catch(e=>error(e.message))}>Обнови резултата</button></div>
 {err&&<p role="alert">{err}</p>}
 {a&&<><p>{when(a.time)} · {a.count} общо · {a.active} активни · {a.rows.length} с уникален валиден EAN и PNK</p>
 {info.last&&<label><input type="checkbox" checked={show} onChange={e=>{last(e.target.checked);f("")}}/> Последно подадени редове</label>}
 <strong>{zero} за нулиране · {active} с наличност · {rows.length-zero-active} извън фийда</strong>
 <p>{Array.from(counts).map(([k,n])=>k+" ("+n+")").join(" · ")}</p>
 <p>Нетни суми в EUR. При нулиране се запазва проверената цена от eMAG. При проверена позиция 1 от 1 се използва Shopify +25% с ДДС при спазени лимити и марж. При по-ниска основна цена или загубен Buy Button цената се запазва за ръчна проверка. Без данни за конкуренцията запазваме цената на eMAG. Минимумите са закръглени нагоре до цент, максимумите надолу. При липсваща комисиона използваме 25% само за проверка на маржа. При липса на лимити се допуска само нулиране със същата нетна цена.</p>
 <div><select aria-label="Група" value={filter} onChange={e=>f(e.target.value)}><option value="">Всички</option>{Array.from(counts.keys()).map(k=><option key={k}>{k}</option>)}</select> <input placeholder="ID, EAN, PNK или име" value={q} onChange={e=>search(e.target.value)}/></div>
 <div style={{overflow:"auto",maxHeight:420}}><table style={{minWidth:1190}}><thead><tr>{["ID","EAN","PNK","Продукт","Решение","eMAG бр.","BG бр.","Цел бр.","eMAG","Shopify с ДДС","Нетна цел","Мин.","Макс.","Основна","Купи","Ком. %"].map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>{selected.map(r=><tr key={r.id}>{[r.id,r.ean,r.pnk,r.title,r.review&&!r.reason.includes("Buy Button")?r.reason+" · Проверка Buy Button":r.reason,r.stock,r.qty,r.target,fmt(r.sale),fmt(r.gross),r.exact??fmt(r.price),fmt(r.min),fmt(r.max),fmt(r.best),r.buy,r.fee].map((x,i)=><td key={i}>{x??"—"}</td>)}</tr>)}</tbody></table></div>
 {!show&&<div>{zero>0&&<button className="btn" disabled={busy} onClick={()=>send("enable","zero")}>Разреши само нулиране ({zero})</button>} {active>0&&<button className="btn" disabled={busy} onClick={()=>send("enable","all")}>Разреши всички проверени ({zero+active})</button>} {info.enabled>0&&<button className="btn" disabled={busy} onClick={()=>send("stop")}>Спри подаването от Hub</button>}</div>}
 </>}
 </div>
}
