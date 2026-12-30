import {categoryLabels} from "./Categories";

export type Field={id:number;name:string;values:string[]};
export type Schema={allowed:boolean;fields:Field[]};
export type Schemas=Record<string,Schema>;
type Product={title:string;category?:string;options?:{name:string;value:string}[]};
export type Result={source:string;facts:Record<string,string[]>;fields:(Omit<Field,"values">&{value:string;selected:string[]})[];ready:boolean};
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
// BG category/read returns display labels such as "Цвят:". Keep values and API IDs intact.
const fieldKey=(label:string)=>norm(label).replace(/\s*[:：]$/u,"");
const colors="Бял Черен Сив Бежов Зелен Син Розов Червен Оранжев Кафяв Златист Сребрист Жълт Прозрачен Натурален".split(" ").concat("Слонова кост");
const materials="Стъкло Метал Дърво Бамбук MDF Керамика Порцелан Пластмаса Памук Полиестер Жакард Кадифе Лен Ратан Юта Силикон".split(" ").concat("Неръждаема стомана","Мангово дърво");
export function attributes(category:string,p:Product,description:string,schemas:Schemas={}):Result{
 if(!Object.prototype.hasOwnProperty.call(categoryLabels,category))throw Error("category");
 const facts=new Map<string,Set<string>>();
 function add(name:string,v:string){
  const k=fieldKey(name),value=v.trim();
  if(!k||!value||value.length>240||/[<>]/.test(value))return;
  const set=facts.get(k)||new Set<string>();set.add(value);facts.set(k,set);
 }
 const clean=description.replace(/<\/(?:p|tr|li|div|h[1-6])>|<br[^>]*>/gi,"\n").replace(/<\/t[dh]>/gi," ").replace(/<[^>]*>/g,"").replace(/&nbsp;|\u00a0/g," ");
 const lines=clean.split(/[\n;]|[|•](?=\s*[^:|•\n]{2,45}:)/u).map(x=>x.trim());
 for(const line of lines){
  const pair=line.replace(/^Технически характеристики:\s*/iu,"").match(/^[•*–-]?\s*([^:]{2,45}):\s*(.+)$/u);
  if(pair)add(pair[1],norm(pair[1])==="състав"?pair[2].split(". ")[0].replace(/[.]$/u,""):pair[2]);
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
 if(category==="1566"&&/^възглавница за под(?:\s|,)/iu.test(p.title))add("Тип продукт","Възглавница за под");
 const schema=schemas[category]||local[category];
 const source=schemas[category]?"API":schema?"Редактор":"Липсва схема";
 const fields=(schema?.fields||[]).map(({id,name,values})=>{
  const candidates=new Set(Array.from(facts.get(fieldKey(name))||[],norm));
  if(!candidates.size&&fieldKey(name)==="тип продукт"){
   const prefix=norm(parts[0]);
   const options=values.filter(x=>prefix===norm(x)||prefix.startsWith(norm(x)+" "));
   if(options.length===1)candidates.add(norm(options[0]));
  }
  // Match explicit Bulgarian product wording only against this field's accepted values.
  const title=norm(p.title);
  function chooseOne(...labels:string[]){
   if(candidates.size)return;
   const accepted=values.filter(x=>labels.some(label=>norm(label)===norm(x)));
   if(accepted.length===1)candidates.add(norm(accepted[0]));
  }
  if(category==="1569"&&id===3157&&/^свещи? без аромат(?: |,|$)/u.test(title)&&
     !facts.has("аромат")&&!/ароматизирана|с аромат на/iu.test(clean))
    chooseOne("Без аромат","Без парфюм","Без мирис");
  if(category==="2086"&&id===5704&&/^диспенсър за сапун /u.test(title))
    chooseOne("Дозатор за сапун","Диспенсър за сапун");
  if(category==="1567"&&id===5704){
   if(/^декоративна фигура /u.test(title))chooseOne("Декоративна фигурка","Фигурка","Фигура");
   if(/^декоративен панел /u.test(title))chooseOne("Декоративен панел","Панел");
   if(/^декоративно пано /u.test(title))chooseOne("Пано","Декоративно пано");
  }
  if(category==="1611"&&id===7266&&/^купа за салата /u.test(title))chooseOne("Салата","Салати");
  if(category==="1572"&&id===10714&&/^ароматни потпури /u.test(title))chooseOne("Потпури");
  if(category==="2555"&&id===6160&&/^кутия за съхранение /u.test(title))chooseOne("Кутия","Кутия за съхранение");
  // BG editor 1566 / 6372 accepts repeated fields. A weave is not a fibre.
  if(category==="1566"&&id===6372){
   const blends=[...candidates,...Array.from(facts.get("състав")||[],norm)]
    .filter(x=>/^(?:памук|полиестер)\s*(?:и|\/)\s*(?:памук|полиестер)$/u.test(x));
   if(blends.length&&[...candidates].every(x=>x==="жакард"||blends.includes(x))&&
      [...(facts.get("състав")||[])].every(x=>blends.includes(norm(x)))&&
      !p.options?.some(o=>norm(o.name)==="материал")){
    const fibres=blends[0].match(/памук|полиестер/gu)||[];
    const selected=fibres.map(v=>values.find(x=>norm(x)===v)||"");
    if(selected.every(Boolean)&&new Set(selected).size===2)return {id,name,value:selected.join(" / "),selected};
   }
  }
  // A clip count is not drying length. Accept only an explicit, unambiguous
  // capacity in metres and only when it also matches an allowed eMAG value.
  if(category==="1658"&&id===8051&&[...candidates].some(x=>!/^\d+(?:[.,]\d+)?\s*[мm]$/u.test(x)||Number(x.replace(",",".").replace(/\s*[мm]$/u,""))<=0))
   return {id,name,value:"",selected:[]};
  const exact=values.filter(x=>candidates.has(norm(x)));
  const value=candidates.size===1&&exact.length===1?exact[0]:"";
  return {id,name,value,selected:value?[value]:[]};
 });
 return {source:schema&&!schema.allowed?"Без достъп":source,fields,
  facts:Object.fromEntries([...facts].slice(0,40).map(([k,v])=>[k,[...v].slice(0,6)])),
  ready:!!schema?.allowed&&fields.length>0&&fields.every(f=>!!f.value)};
}
