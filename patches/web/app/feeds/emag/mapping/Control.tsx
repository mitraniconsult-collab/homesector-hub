"use client";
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
type CatalogData={schemas?:import("@/lib/emag/Characteristics").Schemas;phase:string;scanned:number;finished?:number;lookup?:string;total?:number;excluded?:number;issues?:Record<string,number>;rows:{ean:string;title:string;emag?:string;option?:string;qty:number;category:string;match?:string;pnk?:string;details?:Spec;check?:string;emagGross?:number;supported:boolean}[]};
// Manual eMAG.bg EAN search, 2026-12-30. Informational only, never attach by title.
const reviewed:Record<string,{pnk:string;note:string;title:string}>={
 "3560233841230": {
  "pnk": "D45LY63BM",
  "note": "Типът в eMAG е парфюмиран восък. Свери аромата.",
  "title": "Ароматна свещ Ilan 130гр, Кадифено Червено Стъкло, 28ч Горене"
 },
 "3560232864193": {
  "pnk": "D0WYWJ3BM",
  "note": "Бамбук, 46 см",
  "title": "Изкуствен бамбук 46 см, Atmosphera, естествен, със саксия от естествени материали"
 },
 "3560237549996": {
  "pnk": "D8KSJCMBM",
  "note": "Green Harmony, размерите са закръглени",
  "title": "Поставка за сапун, Green Harmony, Керамика, Зелено, 14x10x3 см"
 },
 "3560237583273": {
  "pnk": "DXNNH2YBM",
  "note": "Свери материалите и размерите",
  "title": "Кутия за съхранение с 2 чекмеджета, 20 x 25 x 14,5, кафява"
 },
 "3560239402312": {
  "pnk": "DYH7HSMBM",
  "note": "Red Berries срещу Wildberry",
  "title": "Свещ Nina XL Wildberry, Ароматна, 13,5x12,5 см, 500 гр"
 },
 "3560231051976": {
  "pnk": "D2F09C3BM",
  "note": "4 подложки, провери стойката",
  "title": "Комплект от 4 поставки за чаши Marble, метална поставка, 11 x 5 см"
 },
 "3560232708466": {
  "pnk": "D12S4MYBM",
  "note": "Natureo, провери цвета",
  "title": "Тоалетна четка с опора Resin Natureo, полимер, дърво, 9,1 x H 35,5 cm"
 },
 "3560232782428": {
  "pnk": "D6YRXPYBM",
  "note": "Бежов, 60 л",
  "title": "Кош за пране, бежов, пластмасов, 60 литра, 35,2 x 45 x H 65,8 cm"
 },
 "3560233808875": {
  "pnk": "DV2JNCMBM",
  "note": "Слонова кост срещу крем",
  "title": "Покривало за легло, Ресни, 130 х 180 см, Памук, Крем"
 },
 "3560234489660": {
  "pnk": "DKMQRFYBM",
  "note": "Fixy срещу Edge",
  "title": "Комплект от 3 рафта 5five Simply Smart Edge, MDF, естествен, лесен монтаж"
 },
 "3560238658659": {
  "pnk": "DH7S0KMBM",
  "note": "Провери десена Jungle",
  "title": "Памучен килим, 120x170 см, зелен"
 },
 "3560239460695": {
  "pnk": "DNV0NCMBM",
  "note": "Роза, 500 мл, провери серията Kili",
  "title": "Масло с аромат на роза, 500 мл"
 },
 "3560239460770": {
  "pnk": "D940MZMBM",
  "note": "Сандалово дърво, 500 мл, провери серията Kili",
  "title": "Масло с аромат на сандалово дърво, 500 мл"
 },
 "3560232601927": {
  "pnk": "DHYN483BM",
  "note": "Провери модела Rivi и вида палма",
  "title": "Изкуствена палма Atmosphera 52 см, в черна саксия, естествен вид, тропически декор"
 },
 "3560237546131": {
  "pnk": "DHJ750YBM",
  "note": "Joia срещу 5five Premium, различна марка и комплект",
  "title": "Комплект кърпи 5five Premium, памук 560гр, горчица, 30х50см"
 },
 "3560231557874": {
  "pnk": "DT5G4VMBM",
  "note": "40 л срещу Erader 45 л",
  "title": "Кош за пране Erader, плетен, 38x22xH 55 см, 45 литра"
 },
 "3560233526007": {
  "pnk": "D7VMPJ3BM",
  "note": "Alix, черна, Ø38 см",
  "title": "Холна маса, Atmosphera, модел Alix, черна, кръгъл плот 38 см и заоблен крак, елегантен аксесоар за хол и спалня, идеална за бохо, винтидж и минималистичен стил, компактна и декоративна"
 },
 "3560234469334": {
  "pnk": "D0Q7TLMBM",
  "note": "Провери десена и цвета на Lilou",
  "title": "Възглавница с жълт люляк 45x45"
 },
 "3560238322093": {
  "pnk": "DV34L1BBM",
  "note": "Провери обема 65 л",
  "title": "Бамбуков кош за пране Sicel, 40 x 40 x 58 см"
 },
 "3560231042615": {
  "pnk": "D4B5KY2BM",
  "note": "2 нива, черен, 49,5 см",
  "title": "Сушилник за съдове, 5five Simply Smart, 2 нива, стабилна метална конструкция с отцедник и поставка за прибори, цялостна система за организация на кухнята, модерен и функционален дизайн, 49.5x37x30 см, черен"
 },
 "3560231558598": {
  "pnk": "D40GJX2BM",
  "note": "Златист, 48 см, провери MDF",
  "title": "Етажерка за стена, метална, 48 x 12 x 20 см, желязо и MDF, златиста"
 },
 "3560233568908": {
  "pnk": "DM6K7N7BM",
  "note": "Провери нюанса лешник",
  "title": "Маса за кафе Atmosphera ALIX кръгла, кафяви нюанси, diameter 38cm, височина 50cm"
 },
 "3560232679438": {
  "pnk": "DR84H73BM",
  "note": "Черна срещу кафява, провери модела",
  "title": "Конзола, 5five Simply Smart, Алуминий, МДФ, Метална рамка, Имитация на естествено дърво, Тънка конструкция, За коридор, Хол, Офис, Елегантен характер, Издръжливо решение, 30 x 80 x 80 см, Кафяв"
 },
 "3560232690754": {
  "pnk": "DH7B502BM",
  "note": "Giuseppe, 49 × 39 см",
  "title": "Окачена етажерка, Atmosphera, Giuseppe, Стабилна конструкция с минималистичен и модерен дизайн, Лесна система за закрепване към стена, Идеална за излагане на книги, растения или декорации, Размери 49x39 см, Черна"
 },
 "3560233822956": {
  "pnk": "D6P7WJ3BM",
  "note": "Трева в саксия, 100 см",
  "title": "Изкуствена трева в саксия 100 см, Atmosphera, зелена, размери на саксията 18x18x14.5 см"
 },
 "3560237550015": {
  "pnk": "DYCFJCMBM",
  "note": "Green Harmony, закръглен диаметър",
  "title": "Четка за тоалетна Green Harmony, Ceramic, Green, 10x41 см"
 },
 "3560237556192": {
  "pnk": "DWRY6X3BM",
  "note": "Конзолна маса срещу скрин",
  "title": "Скрин, Atmosphera, Практична употреба, Модерен индустриален стил, Две просторни чекмеджета, Черен цвят, Здрава конструкция, Идеален за коридор или спалня"
 },
 "3560238509692": {
  "pnk": "DPZ2BZMBM",
  "note": "Бежова, 180 см, провери формата",
  "title": "Покривка за маса, Atmosphera, Кръгла, 180см, Бежова"
 }
};
function Catalog({start,disabled}:{start:()=>void;disabled:boolean}){
 const [filter,choose]=useState(''),[search,query]=useState('');
 const [data,set]=useState<CatalogData|null>(null);
 useEffect(()=>{
 let closed=false,timer:ReturnType<typeof setTimeout>;
 async function refresh(){
 try{
 const r=await fetch("/api/feeds/emag/batch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"catalog"})});
 if(!r.ok)throw Error();
 const x:CatalogData=await r.json();
 if(closed)return;
 set(x);
 if(x.phase==="running")timer=setTimeout(refresh,12000);
 }catch{if(!closed)set({phase:"failed",scanned:0,rows:[]})}
 }
 void refresh();return ()=>{closed=true;clearTimeout(timer)}
 },[]);
 if(!data||data.phase==="running")return <p>Проверка на Shopify · {data?.scanned||0} проверени варианта</p>;
 if(data.phase!=="done")return <p>Проверката е прекъсната. Няма подадени данни от нея.</p>;
 const pending=data.rows.filter(x=>x.match==="new"&&(x.check==="ok"||x.check==="deferred"));
 const visible=data.rows.filter(x=>(filter.startsWith("schema:")?x.check==="schema"&&x.emag===filter.slice(7):filter.startsWith("match:")?data.lookup==="verified"&&x.match===filter.slice(6):filter==="variants"?!!x.option&&x.check==="ok":!filter||(x.check||"missing")===filter)&&[x.ean,reviewed[x.ean]?.pnk,x.title,x.option,x.category,x.emag,categoryLabels[x.emag||""]].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
 const reasons:Record<string,string>={deferred:"Чернова за допълване",access:"Без достъп до категорията",schema:"Липсва схема eMAG",attributes:"Непълни характеристики",ok:"Проверен",missing:"За категоризация",option:"Опция",photo:"Снимка за варианта",changed:"Променен в Shopify",identity:"Идентификатор",commercial:"Цена или наличност",content:"Снимки или описание",dimensions:"Размери",capacity:"Капацитет",assortment:"Асортимент",product:"Статус на продукта",part:"Формат на кода",sku:"Липсва SKU",category:"Марка или категория",longTitle:"Дълго име"};
 const missingSchemas=new Map<string,number>();
 for(const x of data.rows)if(x.check==="schema"&&x.emag)missingSchemas.set(x.emag,(missingSchemas.get(x.emag)||0)+1);
 const keys=Array.from(new Set(data.rows.map(x=>x.check||"missing")));
 return <details><summary>Каталог Shopify · {data.scanned} проверени · {data.rows.length} за обработка</summary>
 <p>{when((data.finished||0)*1000)} · Валиден уникален EAN с наличност в България · {data.total} · Вече известни или запазени · {data.excluded} · Невалиден EAN · {data.issues?.invalid||0} · Дублиран EAN · {data.issues?.ambiguous||0}</p>
 <p>{data.lookup==="verified"?"Сверено с eMAG":data.lookup==="failed"?"Неуспешна връзка с eMAG API":"Очаква настройка на eMAG API"} · Свързани категории · {data.rows.filter(x=>x.supported).length} · Преминали проверките в Hub · {data.rows.filter(x=>x.check==="ok").length} · Нови продукти · {data.lookup==="verified"?data.rows.filter(x=>x.match==="new").length:"неизвестно"} · Нови за импорт като чернови · {data.lookup==="verified"?pending.length:"неизвестно"} · От тях за допълване или сверка · {data.lookup==="verified"?pending.filter(x=>x.check==="deferred").length:"неизвестно"} · За добавяне на оферта · {data.lookup==="verified"?data.rows.filter(x=>x.match==="attach").length:"неизвестно"}</p>
 {data.schemas&&<details><summary>Допустими стойности по категории в eMAG</summary>
 {Object.entries(data.schemas).filter(([id])=>data.rows.some(x=>x.emag===id)).map(([id,s])=><details key={id}><summary>{id} · {categoryLabels[id]}</summary>
 {s.fields.map(f=><p key={f.id}>{f.id} · {f.name} {f.values.join(" | ")||"Няма списък"}</p>)}</details>)}</details>}
 {missingSchemas.size>0&&<details><summary>Липсващи схеми по категории ({missingSchemas.size})</summary>
 <p>Изберете категория, за да видите засегнатите варианти.</p>
 {Array.from(missingSchemas).sort((a,b)=>b[1]-a[1]).map(([id,count])=><button type="button" className="btn" key={id} onClick={()=>{choose("schema:"+id);query("")}}>{id} · {categoryLabels[id]} ({count})</button>)}</details>}
 {data.lookup==="verified"&&pending.length>0&&<button className="btn" disabled={disabled} onClick={start}>Подготви всички допустими нови продукти</button>}
 <div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap",marginBlock:12}}>
 <input aria-label="Търсене в каталога" placeholder="EAN, име, опция или категория" value={search} onChange={e=>query(e.target.value)}/>
 <select aria-label="Резултат от проверката" value={filter} onChange={e=>choose(e.target.value)}><option value="">Всички</option>{filter.startsWith("schema:")&&<option value={filter}>Липсва схема · {categoryLabels[filter.slice(7)]}</option>}{data.lookup==="verified"&&<><option value="match:new">Нови продукти</option><option value="match:attach">Съществуващи без оферта</option><option value="match:hold">За ръчна проверка в eMAG</option></>}<option value="variants">Проверени варианти ({data.rows.filter(x=>x.option&&x.check==="ok").length})</option>{keys.map(k=><option key={k} value={k}>{reasons[k]||k} ({data.rows.filter(x=>(x.check||"missing")===k).length})</option>)}</select>
 <button className="btn" disabled={!visible.length} onClick={()=>exportDetails(visible.map(x=>({...x,category:x.emag||"",error:x.check})))}>Характеристики на показаните · JSON</button>
 <span>{visible.length} от {data.rows.length} · {new Set(data.rows.map(x=>x.emag).filter(Boolean)).size} категории с продукти</span></div>
 <div style={{maxHeight:420,overflow:"auto"}}><table><thead><tr><th>EAN</th><th>Продукт</th><th>Бр.</th><th>Shopify</th><th>Категория eMAG</th><th>Hub</th><th>Каталог eMAG</th></tr></thead><tbody>{visible.map(x=><tr key={x.ean}><td>{x.ean}</td><td>{x.title}{x.option&&<strong> · {x.option}</strong>}{x.emagGross&&<div>eMAG · {(x.emagGross/100).toFixed(2)} € с ДДС · минимум 30% марж преди комисиона</div>}</td><td>{x.qty}</td><td>{x.category.split(" > ").pop()}</td><td>{x.emag?x.emag+" · "+categoryLabels[x.emag]:"—"}</td><td><Fields spec={x.details}/>{reasons[x.check||"missing"]||x.check}</td><td>{x.match==="attach"?"Оферта "+x.pnk:x.match==="hold"?(reviewed[x.ean]?<details><summary>Проверка · {reviewed[x.ean].pnk}</summary>{reviewed[x.ean].title}<p>{reviewed[x.ean].note}</p></details>:"Проверка"):x.match==="new"?(x.supported?"Нов":"Без връзка с категория"):"За сверка"}</td></tr>)}</tbody></table></div></details>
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
 const [active,mark]=useState<{created:number;until:number;ids:string[]}|null>(null);
 const url="/api/feeds/emag/batch";
 const status=(q:{count:number;until:number})=>q.until>Date.now()?q.count+" продукта · XML до "+new Date(q.until).toLocaleString("bg-BG",{timeZone:"Europe/Sofia"}):q.until?"XML е изтекъл. Проверете в eMAG дали е приет, преди да приключите партидата.":"Няма активна партида.";
 useEffect(()=>{fetch(url,{cache:"no-store"}).then(x=>x.json()).then(x=>{show(status(x));setNext(x.next||0);if(x.until>0){mark(x);stamp(x.attempt?.time>=x.created&&x.attempt.ids?.join()===x.ids.join()?"Последно генериране на XML за тази партида · "+when(x.attempt.time):"Още няма генериран XML за тази партида.")}}).catch(()=>show("Проверете връзката."))},[]);
 async function submit(action:string,prices?:unknown):Promise<void>{
 toggle(true);show("");
 try{
 const codes=list.trim().split(/[\s,;]+/);
 const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,codes,finish:active?.created,approved:prices??entries.map(x=>x.b)})});
 const q=await r.json();if(!r.ok)throw Error(q.error||"Грешка");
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
 <Catalog disabled={!!active||busy} start={()=>void submit("auto")}/>
 {active&&active.until<=Date.now()&&<button className="btn" disabled={busy} onClick={()=>{
  if(window.confirm("Проверих отчета на eMAG за тази партида. Всички продукти са отхвърлени и няма приети редове. Да проверя отново същите продукти и да отворя XML за 4 часа? След това сверете категориите преди нов импорт."))void submit("retryRejected")
 }}>Повтори изцяло отказана партида</button>}
 {active&&<div>№ {active.ids?.join(", ")} <button className="btn" disabled={busy} onClick={()=>{if(window.confirm("Проверих успешния импорт в eMAG и спрях повторението на графика. Да приключа партидата?"))void submit("finish")}}>Приключи внесена партида</button></div>}
 <textarea aria-label="EAN за нови продукти" value={list} disabled={busy} onChange={e=>{change(e.target.value);update([]);check(false)}}/>
 <button className="btn" disabled={!list.trim()||busy} onClick={()=>submit("preview")}>Преглед на партидата</button>
 <p role="status">{note}</p>
 {entries.map(x=><div key={x.ean}><Fields spec={x.details}/>{x.ean} · {x.b?x.b.phrase+(x.b.option?", "+x.b.option:"")+" · "+x.capacity+" · категория "+x.b.category+" · "+(x.b.gross/100).toFixed(2)+" € · "+x.b.units+" бр. · №"+x.b.id:"Спрян · "+x.error}</div>)}
 {entries.length>0&&entries.every(x=>x.b)&&<><label><input type="checkbox" checked={confirmed} onChange={e=>check(e.target.checked)}/> Проверих баркодовете в eMAG и категорията. След импорта проверявам характеристиките и GPSR преди публикуване.</label><button className="btn" disabled={!confirmed||busy} onClick={()=>submit("queue")}>Подготви XML за eMAG</button></>}
 </details>
}
export default function Control(){
 const [info,setInfo]=useState<{audit?:Audit;enabled:number;last?:{time:number;count:number;skipped:number;held?:Decision[];expired?:boolean;scopeTime?:number;rows:Decision[]}}>({enabled:0});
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
   if(action==="audit"){if(file)data.set("file",file);else if(manual.trim())data.set("manual",manual.trim())}
   const r=await fetch(path,{method:"POST",body:data}),x=await r.json();if(!r.ok)throw Error(x.error);
   await reload();last(false);f("");search("")
  }catch(e){error(e instanceof Error?e.message:"Неуспешна заявка")}finally{set(false)}
 }
 return <div className="card stack" style={{marginTop:18}}>
 <h2>eMAG BG · контрол на цени и наличности</h2><NewBatch/>
 <p><strong>№2566 · Oya</strong> · Задържана с 0 бр. в eMAG.bg до поправка на цвета. Баркод 3560232574474 е син в Shopify и е обявен като оранжев в eMAG. Старите отчети показват стойностите към момента на проверката.</p>
 <p>В основния списък има {info.enabled} оферти. Графикът се управлява в eMAG. След 7 дни се запазва синхронизацията на количества при непроменена цена. За промяна на цена или възстановяване на нулирана оферта е нужна нова сверка. Фийд №1751 обновява само съществуващи оферти. Onyx №3483 е потвърден отделно и е добавен към първоначалната група до следващата сверка.</p>
 {info.last&&<p>Последно подаден XML · {when(info.last.time)} · {info.last.count} реда · {info.last.skipped} пропуснати. <a href="https://marketplace.emag.bg/feed/history/1751" target="_blank" rel="noopener noreferrer">Проверете приемането в eMAG</a>. Проверката на XML също се отчита като подаване.</p>}
 {info.last?.scopeTime&&<p>Последно подаване по списък от {when(info.last.scopeTime)} · {info.last.expired?"ограничен режим":"стандартен режим"}</p>}
 {info.last?.held?.length ? <details><summary>Пропуснати оферти при последното подаване ({info.last.held.length})</summary>
 <div style={{overflow:"auto",maxHeight:320}}><table><thead><tr>{["№","EAN","Продукт","Причина","BG бр.","Shopify €","Нетна цел","Мин.","Макс."].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{info.last.held.map(r=><tr key={r.id}>{[r.id,r.ean,r.title,r.reason,r.qty,fmt(r.gross),fmt(r.net),fmt(r.min),fmt(r.max)].map((x,i)=><td key={i}>{x??"—"}</td>)}</tr>)}</tbody></table></div></details>:null}
 <label>Експорт от eMAG до 4 часа · XLSX с цени, лимити и наличности <input type="file" accept=".xlsx" onChange={e=>choose(e.target.files?.[0]||null)}/></label>
 <details><summary>Ръчна сверка на проверени оферти</summary><p>JSON масив от редове [ID, EAN, PNK, бройки, нетна цена, минимум, максимум, основна цена, комисиона %, позиция]. Въведете само активни оферти 3P с 20% ДДС в EUR. Файлът има предимство.</p><textarea aria-label="Проверени оферти" style={{width:"100%"}} value={manual} onChange={e=>paste(e.target.value)}/></details>
 <div><button className="btn primary" disabled={busy} onClick={()=>send("audit")}>{busy?"Проверявам…":file||manual?"Свери с Shopify":"Прочети Shopify без импорт"}</button> <button className="btn" disabled={busy} onClick={()=>reload().catch(e=>error(e.message))}>Обнови резултата</button></div>
 {err&&<p role="alert">{err}</p>}
 {a&&<><p>{when(a.time)} · {a.count} общо · {a.active} активни · {a.rows.length} с уникален валиден EAN и PNK</p>
 {info.last&&<label><input type="checkbox" checked={show} onChange={e=>{last(e.target.checked);f("")}}/> Последно подадени редове</label>}
 <strong>{zero} за нулиране · {active} с наличност · {rows.length-zero-active} извън фийда</strong>
 <p>{Array.from(counts).map(([k,n])=>k+" ("+n+")").join(" · ")}</p>
 <p>Нетни суми в EUR. При нулиране се запазва проверената цена от eMAG. За наличните се проверява крайната цена с ДДС. Минимумите са закръглени нагоре до цент, максимумите надолу. При липсваща комисиона използваме 25% само за проверка на маржа. При липса на лимити се допуска само нулиране със същата нетна цена.</p>
 <div><select aria-label="Група" value={filter} onChange={e=>f(e.target.value)}><option value="">Всички</option>{Array.from(counts.keys()).map(k=><option key={k}>{k}</option>)}</select> <input placeholder="ID, EAN, PNK или име" value={q} onChange={e=>search(e.target.value)}/></div>
 <div style={{overflow:"auto",maxHeight:420}}><table style={{minWidth:1190}}><thead><tr>{["ID","EAN","PNK","Продукт","Решение","eMAG бр.","BG бр.","Цел бр.","eMAG","Shopify с ДДС","Нетна цел","Мин.","Макс.","Основна","Купи","Ком. %"].map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>{selected.map(r=><tr key={r.id}>{[r.id,r.ean,r.pnk,r.title,r.reason,r.stock,r.qty,r.target,r.exact??fmt(r.sale),fmt(r.gross),r.exact??fmt(r.price??r.net),fmt(r.min),fmt(r.max),fmt(r.best),r.buy,r.fee].map((x,i)=><td key={i}>{x??"—"}</td>)}</tr>)}</tbody></table></div>
 {!show&&<div>{zero>0&&<button className="btn" disabled={busy} onClick={()=>send("enable","zero")}>Разреши само нулиране ({zero})</button>} {active>0&&<button className="btn" disabled={busy} onClick={()=>send("enable","all")}>Разреши всички проверени ({zero+active})</button>} {info.enabled>0&&<button className="btn" disabled={busy} onClick={()=>send("stop")}>Спри подаването от Hub</button>}</div>}
 </>}
 </div>
}
