"use client";
import {useState} from "react";
import {listingId} from "@/lib/emag/ListingRules";
import {categoryLabels} from "@/lib/emag/Categories";

type Row={pnk?:string;marketTitle?:string;permission?:string;ean:string;sku:string;variant:string;title:string;brand:string;leaf:string;qty:number;match:string;category:string};
type Checked={ean:string;variant:string;sku:string;category:string;units?:number;gross?:number;check:string;label?:string;attributes?:[number,string[]][];missing?:string[]};
type Directory={plan?:Record<string,number>;rows:Row[];key:string;finish:number;parts:Record<string,Checked[]>};
type PickBatch={positive?:boolean;receipt?:string;drafts?:boolean;key:string;finish:number;page:number;codes:string[]};
async function request(data:object){
 const r=await fetch("/api/feeds/emag/batch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
 const x=await r.json();if(!r.ok)throw Error(x.error||"Проверете връзката.");return x;
}
const names:Record<string,string>={hold:"Сверка с eMAG",attach:"Прикачване",missing:"Без категория",pending:"За проверка",ok:"Готови за проверка в eMAG",deferred:"Липсващи характеристики или уточнения",commercial:"Цена или наличност",identity:"Конфликт на идентификатори",option:"Опция",photo:"Снимка за варианта",sku:"Липсва код",changed:"Промяна в Shopify",access:"Достъп до категория",part:"Формат на код",product:"Проверка на продукта",content:"Снимки или описание"};
export default function Staging({locked,start}:{locked:boolean;start:(selection:PickBatch)=>void}){
 const [dir,setDir]=useState<Directory|null>(null),[busy,toggle]=useState(false),[note,message]=useState("");
 const [group,filter]=useState(""),[local,physical]=useState(false),[q,search]=useState(""),[cat,category]=useState("");
 const [proof,setProof]=useState<{selection:string;receipt?:string;summary:string;rows:string}|null>(null);
 const [supplier,onlySupplier]=useState(false),[offset,move]=useState(0);
 const [positive,setPositive]=useState(false);
 const [drafts,setDrafts]=useState(false),[eanText,setEans]=useState(""),[first,setFirst]=useState("10");
 const [mode,view]=useState("rows");
 async function run(scan=false,again=false){
  toggle(true);setProof(null);message("Зареждане…");
  try{
   const data:Directory=await request({action:"directory"});setDir(data);
   const pages=[...new Set(data.rows.flatMap((x,i)=>x.match==="new"&&x.category?[Math.floor(i/200)]:[]))];
   let parts=data.parts;
   if(scan)for(const page of pages){
    if(parts[page]&&!again)continue;
    message("Проверка на страница "+(page+1)+" от "+pages.length);
    const result=await request({action:"stage",page,key:data.key,finish:data.finish});
    parts={...parts,[page]:result.staged};setDir({...data,parts});
   }
   message("Запазени страници "+Object.keys(parts).length+" от "+pages.length);
  }catch(e){message((e instanceof Error?e.message:"Неуспешна връзка.")+" Продължете от последната запазена страница.")}finally{toggle(false)}
 }
 const index=new Map(Object.values(dir?.parts||{}).flat().map(v=>[v.ean,v]));
 const all=(dir?.rows||[]).map(x=>{
  const v=index.get(x.ean),state=x.match!=="new"?x.match:!x.category?"missing":v?.check||"pending";
  return {...x,state,v};
 });
 const by:Record<string,number>={};
 for(const x of all)by[x.state]=(by[x.state]||0)+1;
 const mixed=drafts||positive;
 const requested=eanText.trim()?eanText.trim().split(/[\s,;]+/):[];
 const wanted=new Set(requested);
 const n=Number(first);
 const candidates=all.filter(x=>x.state==="ok"&&x.qty===0&&x.v?.units===(positive?3:0)&&(!wanted.size||wanted.has(x.ean)));
 const groups1752=Array.from({length:10},(_,i)=>all.filter(x=>dir?.plan?.[x.ean]===i+1&&x.match==="new"&&x.state==="ok"&&x.qty===0&&x.v?.units===3));
 function selectPlan(i:number){
  const batch=groups1752[i];
  if(!dir||!batch.length||batch.length>200||busy)return;
  setProof(null);setEans("");move(0);
  if(Date.now()>=Math.min(dir.finish*1000+21600000,Date.parse("2027-01-08T00:00:00+02:00"))){
    message("Сверката или потвърждението е изтекло. Проверете сроковете.");return;
  }
  setFirst(String(batch.length));setEans(batch.map(x=>x.ean).join("\n"));
  message("Избрана група "+(i+1)+" · "+batch.length+" допустими. Сверете всички ID, EAN и SKU в eMAG преди пробата.");
 }
 const issue=positive&&!wanted.size?"Въведете потвърдените EAN.":!Number.isInteger(n)||n<1||n>200?"Изберете между 1 и 200 реда.":
  wanted.size!==requested.length?"Списъкът съдържа дублирани EAN.":
  wanted.size&&requested.some(e=>!/^([0-9]{8}|[0-9]{12,14})$/.test(e))?"Проверете формата на EAN.":
  wanted.size&&new Set(candidates.map(x=>x.ean)).size!==wanted.size?"Някои EAN липсват или не отговарят на избраните условия.":"";
 const visible=mixed?(issue?[]:candidates.slice(0,n)):all.filter(x=>(!supplier||x.qty===0&&x.v?.units===3)&&(!local||x.qty>0)&&(!group||x.state===group)&&(!cat||x.category===cat)&&(!q||[x.ean,x.sku,x.title,x.leaf,x.brand,x.v?.label,x.pnk,x.marketTitle,x.v?.missing?.join(" ")].join(" ").toLowerCase().includes(q.trim().toLowerCase())));
 const exportable=visible.filter(x=>x.state==="ok"&&x.v?.attributes?.length);
 function downloadSpecs(){
  const records=exportable.map(x=>({id:listingId(x.variant),ean:x.ean,sku:x.sku,category_id:x.category,
   characteristics:x.v!.attributes!.flatMap(([id,vs])=>vs.map(value=>({id,value})))}));
  if(new Set(records.map(r=>r.id)).size!==records.length||new Set(records.map(r=>r.ean)).size!==records.length){
   message("Дублиран ID или EAN. Проверете избора.");return;
  }
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([JSON.stringify({catalog:dir?.finish,records},null,2)],{type:"application/json"}));
  link.download="emag-bg-characteristics-"+records.length+".json";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
 }

 const buckets=new Map<string,typeof all>();
 for(const x of visible){const label=x.leaf||"—";if(!buckets.has(label))buckets.set(label,[]);buckets.get(label)!.push(x)}
 const eligible=visible.filter(x=>x.state==="ok");
 const limit=supplier&&cat?240:200;
 const from=!mixed&&offset<eligible.length?offset:0;
 const ready=eligible.slice(from,from+limit);
 const selection=JSON.stringify({positive,drafts,key:dir?.key,finish:dir?.finish,codes:ready.map(x=>x.ean)});
 async function preview(){
  toggle(true);setProof(null);message("Повторна проверка и генериране на пробен XML…");
  try{
   const r=await request({action:"preflight",...JSON.parse(selection)});
   if(mixed&&(r.count!==ready.length||r.zero!==(positive?0:ready.length)||positive&&!r.receipt||!Array.isArray(r.rows)||r.rows.length!==ready.length||
     ready.some((x,i)=>r.rows[i]?.[0]!==x.ean||r.rows[i]?.[3]!==x.category||r.rows[i]?.[6]!== (positive?3:0)||r.rows[i]?.[7]!==10)))
    throw Error("Несъответствие в пробата. Презаредете каталога.");
   setProof({selection,receipt:r.receipt,summary:"Проверени "+r.count+" · с нула бройки "+r.zero+" · XML "+r.bytes+" байта · без подаване към eMAG",rows:JSON.stringify(r.rows)});
   message("");
  }catch(e){message(e instanceof Error?e.message:"Неуспешна проба.")}finally{toggle(false)}
 }
 return <details className="card"><summary>Цял каталог · проверка и подготовка на партиди</summary>
 <p>Проверката е независима от активния XML. Запазва резултатите за текущия каталог по 200 записа и не изпраща данни в eMAG. Преди импорт Hub проверява повторно данните в Shopify.</p>
 <button className="btn" disabled={busy} onClick={()=>run()}>Зареди целия каталог</button>{" "}
 <button className="btn" disabled={busy} onClick={()=>run(true)}>Провери всички нови с категория</button>{" "}
 <button className="btn" disabled={busy} onClick={()=>run(true,true)}>Повтори проверката отначало</button>
 <p role="status">{note}</p>
 {dir&&<><p>Общо {all.length} · Налични {all.filter(x=>x.qty>0).length} · Проверени {index.size} · {Object.entries(by).map(([k,n])=>(names[k]||k)+" ("+n+")").join(" · ")}</p>
 <label><input type="checkbox" checked={drafts} disabled={busy} onChange={e=>{setDrafts(e.target.checked);setPositive(false);setEans("");setFirst("10");move(0);setProof(null)}}/> Чернови с 0 бр. от всички категории</label>
 <label><input type="checkbox" checked={positive} disabled={busy} onChange={e=>{setPositive(e.target.checked);setDrafts(false);setEans("");setFirst("10");move(0);setProof(null)}}/> Потвърдени 3 бр. за 10 дни от различни категории</label>
 {mixed?<fieldset disabled={busy}>
 <legend>{positive?"Проверени нови продукти с 3 бр. за 10 дни · Shopify +25%":"Само проверени нови продукти с 0 бр. в Shopify и XML"}</legend>
 {positive&&dir.plan&&<details><summary>План №1752 · 1 959 варианта извън първата проба</summary>
 <p>Показани са само проверените нови варианти с потвърдени 3 бр. Изборът попълва EAN без подаване. Пропуснатите редове остават за сверка.</p>
 {groups1752.map((batch,i)=><button key={i} type="button" className="btn" disabled={busy||!batch.length} onClick={()=>selectPlan(i)}>Група {i+1} · {batch.length} от {i===9?159:200}</button>)}
 </details>}
 <label>Списък EAN {positive?"(задължителен)":"по избор"} <textarea value={eanText} onChange={e=>{setEans(e.target.value);setProof(null)}}/></label>
 <label>Първи редове по реда на каталога <input type="number" min={1} max={200} value={first} onChange={e=>{setFirst(e.target.value);setProof(null)}}/></label>
 <p>{positive?"Използвайте само потвърдени EAN.":"Празен списък включва всички допустими EAN до избрания брой."} Разделяйте кодовете с интервал, нов ред, запетая или точка и запетая.</p>
 {issue?<p role="alert">{issue}</p>:<p>Избрани {visible.length} от {candidates.length} допустими · {new Set(visible.map(x=>x.category)).size} категории · {positive?"3 бр. за 10 дни":"без активиране"}</p>}
 </fieldset>:<>
 <label><input type="checkbox" checked={local} onChange={e=>{physical(e.target.checked);move(0)}}/> Само физическа наличност</label>{" "}
 <label><input type="checkbox" checked={supplier} onChange={e=>{onlySupplier(e.target.checked);move(0)}}/> Само потвърдени 3 бр. за 10 дни</label>{" "}
 <select aria-label="Статус в целия каталог" value={group} onChange={e=>{filter(e.target.value);move(0)}}><option value="">Всички статуси</option>{Object.entries(by).map(([k,n])=><option key={k} value={k}>{names[k]||k} ({n})</option>)}</select>{" "}
 <select aria-label="Категория в целия каталог" value={cat} onChange={e=>{category(e.target.value);move(0)}}><option value="">Всички категории</option>{Object.entries(categoryLabels).map(([k,n])=><option key={k} value={k}>{k} · {n}</option>)}</select>
 <input placeholder="Търси във всички страници" value={q} onChange={e=>{search(e.target.value);move(0)}}/>
 </>}
 <button className="btn" onClick={()=>view(mode==="rows"?"groups":"rows")}>{mode==="rows"?"Групирай по Shopify":"Покажи редове"}</button>
 <p>Избрани {visible.length} · Готови в избора {visible.filter(x=>x.state==="ok").length}</p>
 <div style={{overflow:"auto",maxHeight:460}}>
 {mode==="groups"?<table><thead><tr><th>Група Shopify</th><th>Брой</th><th>Примерни имена</th></tr></thead><tbody>{Array.from(buckets).sort((a,b)=>b[1].length-a[1].length).map(([k,r])=><tr key={k}><td>{k}</td><td>{r.length}</td><td>{Array.from(new Set(r.map(x=>x.title))).slice(0,3).join(" | ")}</td></tr>)}</tbody></table>:
 <table><thead><tr>{["EAN","SKU","Вариант Shopify","Заглавие","Марка","Група Shopify","BG","Категория","Статус","Бройки XML","EUR с ДДС","Опция","PNK","Карта в eMAG","Прикачване","За допълване"].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{visible.slice(0,500).map(x=><tr key={x.ean}>{[x.ean,x.sku,x.variant,x.title,x.brand,x.leaf,x.qty,x.category,names[x.state]||x.state,x.v?.units,x.v?.gross?(x.v.gross/100).toFixed(2):"",x.v?.label,x.pnk,x.marketTitle,x.match==="hold"?(x.permission==="ambiguous"?"Няколко карти":x.permission==="no"?"Не е разрешено":"Изисква проверка"):"",x.v?.missing?.join(", ")].map((v,i)=><td key={i}>{v}</td>)}</tr>)}</tbody></table>}
 </div>
 {mode==="rows"&&visible.length>500&&<p>Показани са първите 500. Изберете филтър или използвайте търсенето.</p>}
 <p>Фийд №1752 не предава характеристиките. След импорта проверете черновите в eMAG. Файлът служи за сверка по продуктов ID и EAN.</p>
 <button type="button" className="btn" disabled={busy||!exportable.length} onClick={downloadSpecs}>Изтегли характеристики за сверка · {exportable.length} (JSON)</button>
 <details><summary>Попълнени характеристики · {visible.reduce((n,x)=>n+(x.v?.attributes?.length||0),0)} полета</summary><textarea readOnly aria-label="Характеристики по EAN" value={JSON.stringify(visible.filter(x=>x.v?.attributes?.length).map(x=>[x.ean,x.sku,x.category,x.v?.attributes]))}/></details>
 <details><summary>Данни за сверка на избраните продукти</summary><textarea readOnly aria-label="Списък за сверка" value={JSON.stringify(visible.map(x=>[x.ean,x.sku,x.variant,x.title,x.brand,x.leaf,x.qty,x.category,x.state,x.v?.units,x.v?.gross,x.v?.label,x.pnk,x.marketTitle,x.permission,x.v?.missing]))}/></details>
 {!mixed&&group==="ok"&&cat&&eligible.length>0&&<p>Позиции {from+1}–{from+ready.length} от {eligible.length}. При нова карта с потвърдено отсъствие на оферти и положително количество цената е Shopify +25%.{" "}
 <button className="btn" disabled={busy||!from} onClick={()=>move(from-limit)}>Предишни {limit}</button>{" "}
 <button className="btn" disabled={busy||from+limit>=eligible.length} onClick={()=>move(from+limit)}>Следващи {limit}</button></p>}
 {positive&&ready.length>0&&<details><summary>Проверка за дублиране и категории · {ready.length} реда</summary>
 <p>Преди импорт свържете в №1752 всеки код със същия номер и име. Проверете отново след запис.</p>
 <ul>{[...new Set(ready.map(x=>x.category))].map(id=><li key={id}>{id} · {categoryLabels[id]} · {ready.filter(x=>x.category===id).length} реда</li>)}</ul>
 <textarea readOnly aria-label="EAN, SKU и ID за проверка на чернови" value={ready.map(x=>[x.ean,x.sku,listingId(x.variant)].join("\t")).join("\n")}/>
 </details>}
 {(mixed||group==="ok"&&cat)&&ready.length>0&&<><button className="btn" disabled={busy} onClick={preview}>Проба без подаване ({ready.length})</button>
 {proof?.selection===selection&&<><p>{proof.summary}</p><details><summary>Проверени данни и характеристики</summary>
 <p>EAN, SKU, ID, категория, име, вариант, бройки, срок, евроцентове с ДДС, характеристики за допълване в eMAG. Пробата не сменя текущия фийд.</p>
 <textarea readOnly aria-label="Резултат от пробата" value={proof.rows}/></details></>}</>}
 {positive&&ready.length>0&&proof?.selection===selection&&proof.receipt&&<button type="button" className="btn" disabled={locked||busy} onClick={()=>{
  if(window.confirm("Да подготвя XML за "+ready.length+" продукта с 3 бр. за 10 дни и цена Shopify +25%?")){
   setProof(null);start({positive:true,receipt:proof.receipt,key:dir.key,page:0,finish:dir.finish,codes:ready.map(x=>x.ean)});
  }
 }}>Подготви XML с 3 бр. за 10 дни ({ready.length})</button>}
 {drafts&&ready.length>0&&proof?.selection===selection&&<button type="button" className="btn" disabled={locked||busy} onClick={()=>{
  if(window.confirm("Да подготвя XML за 4 часа с "+ready.length+" проверени чернови с 0 бр. без активиране?")){
   setProof(null);start({drafts:true,key:dir.key,page:0,finish:dir.finish,codes:ready.map(x=>x.ean)});
  }
 }}>Подготви XML за чернови с 0 бр. ({ready.length})</button>}
 {!mixed&&group==="ok"&&cat&&ready.length>0&&<button className="btn" disabled={locked||busy} onClick={()=>{if(window.confirm("Проверих позиции "+(from+1)+"–"+(from+ready.length)+" от готовите продукти в избраната категория. Да подготвя XML за 4 часа?"))start({key:dir.key,page:0,finish:dir.finish,codes:ready.map(x=>x.ean)})}}>Подготви XML от проверените в категорията ({ready.length})</button>}</>}
 </details>
}
