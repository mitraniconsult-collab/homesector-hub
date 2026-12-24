import {categoryLabels} from "./Categories";

export type Field={id:number;name:string;values:string[]};
export type Schema={allowed:boolean;fields:Field[]};
export type Schemas=Record<string,Schema>;
type Product={title:string;category?:string;options?:{name:string;value:string}[]};
export type Result={source:string;facts:Record<string,string[]>;fields:(Omit<Field,"values">&{value:string})[];ready:boolean};
const field=(id:number,name:string,values:string[]):Field=>({id,name,values});
// Subsets verified in the BG editor. Never substitute a different value when absent.
const local:Schemas={
 "3493":{allowed:true,fields:[
  field(8163,"Тип огледало",["Стъкло","Акрилно стъкло","Кристално","Опушено","Плексиглас","Sable"]),
  field(7219,"Тип монтиране",["За стена","Под","Преносимо"]),
  field(6160,"Тип",["С рамка","Без рамка"])]},
 "1566":{allowed:true,fields:[
  field(5704,"Тип продукт",["Декоративна възглавница","Възглавница за стол","Възглавница за под","Комплект","Класическа възглавница"]),
  field(6372,"Материал",["Кадифе","Плат","Плюш","Жакард","Лен","Велур","Вълна","Вискоза","Юта","Полиестер","Памук"]),
  field(5401,"Цвят",["Cлонова кост","Бежов"])]}
};
const norm=(s:string)=>s.normalize("NFC").toLowerCase().replace(/^cлонова/,"слонова").replace(/\s+/g," ").trim();
const colors="Бял Черен Сив Бежов Зелен Син Розов Червен Оранжев Кафяв Златист Сребрист Жълт Прозрачен Натурален".split(" ").concat("Слонова кост");
const materials="Стъкло Метал Дърво Бамбук MDF Керамика Порцелан Пластмаса Памук Полиестер Жакард Кадифе Лен Ратан Юта Силикон".split(" ").concat("Неръждаема стомана","Мангово дърво");
export function attributes(category:string,p:Product,description:string,schemas:Schemas={}):Result{
 if(!Object.prototype.hasOwnProperty.call(categoryLabels,category))throw Error("category");
 const facts=new Map<string,Set<string>>();
 function add(name:string,v:string){
  const k=norm(name),value=v.trim();
  if(!k||!value||value.length>240||/[<>]/.test(value))return;
  const set=facts.get(k)||new Set<string>();set.add(value);facts.set(k,set);
 }
 const clean=description.replace(/<\/(?:p|tr|li|div|h[1-6])>|<br[^>]*>/gi,"\n").replace(/<\/t[dh]>/gi," ").replace(/<[^>]*>/g,"").replace(/&nbsp;|\u00a0/g," ");
 const lines=clean.split(/[\n;]/).map(x=>x.trim());
 for(const line of lines){
  const pair=line.match(/^[•*–-]?\s*([^:]{2,45}):\s*(.+)$/u);
  if(pair)add(pair[1],pair[2]);
 }
 for(const opt of p.options||[])if(opt.value!=="Default Title")add(opt.name,opt.value);
 const parts=p.title.split(/,\s+/);
 for(const part of parts.slice(1)){
  if(colors.some(c=>norm(c)===norm(part)))add("Цвят",part);
  if(materials.some(c=>norm(c)===norm(part)))add("Материал",part);
  for(const [key,re] of [["Капацитет",/^\d+(?:[.,]\d+)?\s*(?:л|ml|мл|l)$/iu],["Мощност",/^\d+\s*(?:W|Вт)$/iu],["Диаметър",/^(?:Ø|диаметър)\s*\d+(?:[.,]\d+)?\s*(?:см|cm)$/iu],["Размер",/^\d+(?:\s*[xх×]\s*\d+){1,2}\s*(?:см|cm)$/iu]] as const)if(re.test(part))add(key,part.replace(/^(?:Ø|диаметър)\s*/iu,""));
 }
 if(category==="3493"){
  if(p.category==="Wall Mirrors"||p.category?.endsWith(" > Wall Mirrors")||/стенно огледало|монтаж на стена|за окачване на стена/iu.test(p.title+" "+clean))add("Тип монтиране","За стена");
  if(/без рамка/iu.test(p.title+" "+clean))add("Тип","Без рамка");
  if(/(?:^|\s)с (?:[а-я]+ )?рамка|материал на рамката:|рамка от /iu.test(p.title+" "+clean))add("Тип","С рамка");
  const composition=[...(facts.get("материали")||[])].join(" / ");
  if(composition.split("/").some(v=>norm(v)==="стъкло")&&!/акрил|плексиглас|опушено|кристал|стъклена рамка/iu.test(clean))add("Тип огледало","Стъкло");
  for(const v of facts.get("материал на огледалото")||[])add("Тип огледало",v);
 }
 if(category==="1566"){
  const mix=clean.match(/състав:\s*([^.;\n]+)/iu)?.[1];
  if(mix)add("Състав",mix);
 }
 if(category==="1566"&&/^декоративна възглавница /iu.test(p.title))add("Тип продукт","Декоративна възглавница");
 const schema=schemas[category]||local[category];
 const source=schemas[category]?"API":schema?"Редактор":"Липсва схема";
 const fields=(schema?.fields||[]).map(({id,name,values})=>{
  const candidates=new Set(Array.from(facts.get(norm(name))||[],norm));
  if(!candidates.size&&norm(name)==="тип продукт"){
   const prefix=norm(parts[0]);
   const options=values.filter(x=>prefix===norm(x)||prefix.startsWith(norm(x)+" "));
   if(options.length===1)candidates.add(norm(options[0]));
  }
  const exact=values.filter(x=>candidates.has(norm(x)));
  return {id,name,value:candidates.size===1&&exact.length===1?exact[0]:""};
 });
 return {source:schema&&!schema.allowed?"Без достъп":source,fields,
  facts:Object.fromEntries([...facts].slice(0,40).map(([k,v])=>[k,[...v].slice(0,6)])),
  ready:!!schema?.allowed&&fields.length>0&&fields.every(f=>!!f.value)};
}
