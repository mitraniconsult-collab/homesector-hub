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
 // Extract facts from explicit wording. A variant or description conflict remains unresolved.
 const head=norm(p.title),body=norm(clean),all=head+" "+body;
 const collect=(...keys:string[])=>keys.flatMap(k=>Array.from(facts.get(k)||[]));
 const put=(key:string,...keys:string[])=>collect(...keys).forEach(v=>add(key,v));
 const types:Record<string,[string,RegExp,string][]>={
 "1569":[["Тип продукт",/^(?:чаени |ароматна )?свещи? /u,"Свещ"]],
 "2556":[["Тип продукт",/^кош за пране /u,"Кош за дрехи"]],
 "1567":[["Тип продукт",/^(?:комплект )?декоратив(?:но пано|ен панел) /u,"Пана"]],
 "1572":[["Тип",/^пълнител за дифузер /u,"Резерви"]],
 "1177":[["Тип",/^детски дървен пъзел /u,"От дърво"]],
 "3426":[["Тип",/^(?:разтегателен |плъзгащ се )?органайзер /u,"Органайзер"],["Тип",/^(?:сет |комплект )/u,"Комплект"],["Тип",/^(?:сгъваем кош |кош за съхранение |сгъваема кошница )/u,"Кошница за съхранение"],["Тип",/^малка чанта за съхранение /u,"Чанта за съхранение"],["Тип",/^количка /u,"колички"]],
 "3241":[["Тип продукт",/^детски стол /u,"Стол"],["Тип продукт",/^детска маса /u,"Маса"]],
 "1565":[["Тип продукт",/^декоративна ваза /u,"Ваза"]],
 "1591":[["Тип продукт",/^хавлия за баня /u,"Кърпа за баня"]],
 "1593":[["Тип продукт",/^постелка за баня /u,"Килимче"]],
 "343":[["Тип рамка",/^рамка за стена /u,"За стена"]],
 "1550":[["Тип часовник",/^стенен часовник /u,"Стенен"],["Тип часовник",/^настолен часовник /u,"За маса"]],
 "3595":[["Тип продукт",/^комплект подложки за чаши/u,"Комплект поставка за чаши"]],
 "3417":[["Тип продукт",/^детска нощна лампа /u,"Нощна лампа"]],
 "3514":[["Тип продукт",/^детска настолна лампа /u,"Настолна лампа"]],
 "2086":[["Тип продукт",/^(?:керамична )?четка за тоалетна /u,"Четка WC"],["Тип продукт",/^(?:ъглова )?(?:етажерка|рафт) за (?:душ|баня) /u,"Етажерка за баня"],["Тип продукт",/^(?:керамична сапунерка|поставка за сапун) /u,"Сапунерка"],["Тип продукт",/^стойка за кърпи /u,"Поставка за кърпи"],["Тип продукт",/^стойка за тоалетна хартия /u,"Поставка за тоалетна хартия"]],
 "3499":[["Тип",/^изкуствена орхидея /u,"Орхидея"],["Тип",/^изкуствен бонсай /u,"Бонзай"],["Тип",/^изкуствена (?:декоративна )?трева /u,"Трева"],["Тип",/^изкуствено растение /u,"Растения"],["Тип",/^изкуствено цвете /u,"Цвете"],["Тип",/^изкуствено дърво /u,"Дърво"]]
 };
 for(const [key,re,val] of types[category]||[])if(re.test(head)&&!(schemas[category]?.fields||[]).some(f=>fieldKey(f.name)===fieldKey(key)&&f.values.some(x=>head.startsWith(norm(x)+" ")&&norm(x)!==norm(val))))add(key,val);
 if(category==="1569"){
  if(/^(?:чаени )?свещи? без аромат(?: |,|$)/u.test(head)&&!facts.has("аромат")&&!/ароматизирана|с аромат на/u.test(body))add("Парфюм","Без аромат");
  if(/^ароматна свещ /u.test(head)&&!/(?:без (?:мирис|аромат|парфюм)|unscented)/u.test(body+" "+collect("аромат").join(" ").toLowerCase())){
   const scents:Record<string,string>={"jasmine":"Жасмин","rose":"Рози","vanilla":"Ванилия","ванилия (гурме)":"Ванилия","tonka bean":"Зърна тонка","амбър":"Амбър","нероли":"Нероли"};
   const raw=collect("аромат");
   const scent=raw.length===1?scents[norm(raw[0])]:"";
   add("Парфюм",scent||"Ароматизиран");
  }
 }
 if(category==="3499"&&!/външн|екстериор|открито|терас|градин|балкон/u.test(all)&&/за (?:декорация на )?интериор|на закрито|вътрешна употреба|за дома|домашната декорация|на дневната|на етажерка или на бюро|над мебелите|в интериора|интериорна декорация/u.test(all))add("Употреба","Интериор");
 if(category==="1550"&&/кварцов механизъм|кварцов часовник/u.test(all))add("Механизъм","Кварц");
 if(category==="1525"){
  put("Брой рафтове","нива","брой нива");
  for(const m of head.matchAll(/(?:^| )(\d+) (?:нива|рафта|рафтове)(?: |,|$)/gu))add("Брой рафтове",m[1]);
  if(/^стенни рафтове /u.test(head))for(const v of collect("брой рафтове в комплекта")){const m=v.match(/^(\d+)(?: |$)/);if(m)add("Брой рафтове",m[1])}
  if(/^рафт за стена /u.test(head)&&!/(?:нива|отделения|комплект|рафта|етажи)/u.test(all))add("Брой рафтове","1");
 }
 if(["1566","1584","1585","1692","1591","1593","4311","4309"].includes(category)){
  for(const s of collect("състав","материя и пълнеж","материя","материал на калъфката")){
   const m=norm(s).match(/^(?:калъф(?:ка)?\s*[-–:]\s*)?(?:100\s*%\s*)?(полиестер|памук|лен|кадифе|микрофибър|акрил|вълна)$/u);
   if(m)add("Материал",m[1]);
  }
 }
 if(category==="1538"){
  put("Материал конструкция","материал на конструкцията","материал на основата","материал на рамката");
  if(!facts.has("материал конструкция")&&!/крака от|материал на краката|основа от|материал на плота/u.test(body)){
   const materials=collect("материал","материали");
   if(materials.length&&materials.every(v=>/^(?:mdf(?: e1)?|мдф(?: e1)?|метал|масивно мангово дърво|мангово дърво|стомана|метал \(стомана\))$/iu.test(v)))
    for(const v of materials)add("Материал конструкция",/мангово/iu.test(v)?"Дърво":v);
  }
 }
 const dimensions=collect("размер","размери","размери на продукта","размери на артикула","номинален размер");
 for(const v of dimensions){
  const d=norm(v).replace(/(\d),(\d)/g,"$1.$2").replace(/[×х]/gu,"x");
  const pair=d.match(/^(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*(?:см|cm)$/);
  if(pair)add("Размери (см)",Number(pair[1])+" x "+Number(pair[2]));
  if(category==="1538"&&!/комплект|сет от/u.test(head)){
   const round=d.match(/^ø\s*(\d+(?:\.\d+)?)(?:\s*(?:см|cm))?(?:\s*x\s*в?\.?\s*\d+(?:\.\d+)?\s*(?:см|cm))?$/u);
   if(round&&!/овална|елипса/u.test(head)){add("Дължина",round[1]+" cm");add("Ширина",round[1]+" cm")}
   const square=d.match(/^(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*x\s*\d+(?:\.\d+)?\s*(?:см|cm)$/);
   if(square&&+square[1]===+square[2]){add("Дължина",square[1]+" cm");add("Ширина",square[2]+" cm")}
  }
  const labeled=d.match(/^д\.?\s*(\d+(?:\.\d+)?)\s*x\s*ш\.?\s*(\d+(?:\.\d+)?)\s*x\s*в\.?\s*(\d+(?:\.\d+)?)\s*(?:см|cm)$/u)||d.match(/^(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*(?:см|cm)\s*\(д\s*x\s*ш\s*x\s*в\)$/u);
  if(labeled){add("Дължина",labeled[1]+" cm");add("Ширина",labeled[2]+" cm");add("Височина",labeled[3]+" cm")}
  const height=d.match(/(?:^|x)\s*в(?:исочина|\.)?\s*(\d+(?:\.\d+)?)\s*(?:см|cm)$/u);
  const reverse=d.match(/^ш\.?\s*(\d+(?:\.\d+)?)\s*x\s*д\.?\s*(\d+(?:\.\d+)?)\s*x\s*в\.?\s*(\d+(?:\.\d+)?)\s*(?:см|cm)$/u)||d.match(/^(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*(?:см|cm)\s*\(ш\s*x\s*д\s*x\s*в\)$/u);
  if(reverse){add("Дължина",reverse[2]+" cm");add("Ширина",reverse[1]+" cm");add("Височина",reverse[3]+" cm")}
  for(const a of d.matchAll(/(дължина|ширина|височина)\s*(\d+(?:\.\d+)?)\s*(см|cm)/gu))add(a[1],a[2]+" cm");
  if(height)add("Височина",height[1]+" cm");
 }
 if(["3510","3514","3513","366"].includes(category)){
  for(const v of all.matchAll(/(?:^|[^a-z0-9])([eе]\s*(?:14|27)|gu10|g9)(?![a-z0-9])/gu))add("Тип цокъл",v[1].replace(/\s/g,"").replace("е","e"));
  put("Материал тяло","материал на тялото","материал на корпуса");
 }
 if(category==="2555"&&/с капак(?: |,|$)/u.test(head))add("Тип","С капак");
 if(category==="3517")for(const value of collect("степен на защита","ip защита"))if(/^ip\s*\d{2}$/i.test(value))add("Защитен клас",value.replace(/\s/g,""));
 if(category==="2555"&&/^кутия с \d+ чекмеджета/u.test(head))add("Тип","С чекмеджета");
 if(category==="1567"&&/^декоративна кутия-книга/u.test(head))add("Тип продукт","Кутия");
 if(category==="1567"&&/^декоративен кактус /u.test(head))add("Тип продукт","Декоративни предмети");
 if(category==="1572"&&/^дифузер /u.test(head)&&/с ароматни пръчици|с (?:\d+ )?(?:бамбукови |ратанови )?пръчици/u.test(body))add("Тип","Пръчици");
 if(category==="1597"&&/покривка за маса/u.test(head)){
  add("Тип продукт","Покривка");
  if(/диаметър \d+ см/u.test(body))add("Форма","Кръгла");
  put("Материал","състав");
 }
 if(category==="3417"&&/върху нощно шкафче|за нощно шкафче/u.test(body))add("Предназначен за","Нощно шкафче");
 if(category==="3510"){
  if(/метална(?:та)? конструкция|метално тяло/u.test(body)||/^пендел .*, (?:златист )?метал$/u.test(head))add("Материал тяло","Метал");
 }
 if(category==="1538"){
  if(/стоманена конструкция|стоманени крака/u.test(body))add("Материал конструкция","Стомана");
  if(/метални крака|метална конструкция/u.test(body))add("Материал конструкция","Метал");
  if(/дъбова конструкция/u.test(body))add("Материал конструкция","Дърво");
  if(/маса [^.]{1,60}от mdf със защитен лак/u.test(body)&&!/(?:крака|основа) от /u.test(body))add("Материал конструкция","MDF");
 }
 if(category==="3426"&&/изработен от здрав полиестер|текстил от полиестер/u.test(body))add("Материал","Полиестер");
 if(category==="2086"&&/металната конструкция/u.test(body))add("Материал","Метал");
 if(category==="1692"||category==="1585"){
  if(/100\s*%\s*(?:естествен |релефен )?памук/u.test(body)&&!/полиестер|микрофибър/u.test(body))add("Материал","Памук");
 }
 if(category==="1584"&&collect("състав").some(s=>/^полиестер, с ефект /iu.test(s)))add("Материал","Полиестер");
 if(category==="1584")put("Материал","състав");
 if(category==="1566"&&collect("цвят").some(s=>norm(s)==="бежов лен")&&collect("цвят").some(s=>norm(s)==="бежов")){
  const colors=facts.get("цвят");if(colors)for(const s of colors)if(norm(s)==="бежов лен")colors.delete(s);
 }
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
  // Match exact equivalents only. Keep the original API spelling for export.
  function canonical(raw:string){
   const key=norm(raw);
   if([6372,7037,7094,7551].includes(id)){
    if(/^(?:mdf|мдф)(?:[ _-]?e1)?$/u.test(key))return "mdf";
    if(/^(?:полипропилен \(pp\)|pp \(полипропилен\))$/u.test(key))return "полипропилен";
    if(/^100\s*%\s*памук(?:, \d+ нишки\/см²)?$/u.test(key))return "памук";
    if(key==="мдф (агломерат клас e1)"||key==="mdf, fsc сертифицирани")return "mdf";
    if(key==="метал (стомана)")return "стомана";
    if(key==="полиестер (bouclette)")return "полиестер";
    if(key==="акация"&&!values.some(v=>norm(v)==="акация"))return "дърво";
   }
   if([6862,6780,6779,6876].includes(id)){
    const m=key.match(/^(\d+(?:[.,]\d+)?)\s*(см|cm|мм|mm)$/u);
    if(m)return Number(m[1].replace(",","."))/(/^(?:мм|mm)$/u.test(m[2])?10:1)+" cm";
   }
   return key;
  }
  const normalized=new Set(Array.from(candidates,canonical));
  const exact=Array.from(new Set(values.filter(x=>normalized.has(norm(x)))));
  if(normalized.size===1&&exact.length>1){
   const same=exact.find(v=>v===Array.from(facts.get(fieldKey(name))||[])[0])||exact[0];
   return {id,name,value:same,selected:[same]};
  }
  const value=normalized.size===1&&exact.length===1?exact[0]:"";
  return {id,name,value,selected:value?[value]:[]};
 });
 return {source:schema&&!schema.allowed?"Без достъп":source,fields,
  facts:Object.fromEntries([...facts].slice(0,40).map(([k,v])=>[k,[...v].slice(0,6)])),
  ready:!!schema?.allowed&&fields.length>0&&fields.every(f=>!!f.value)};
}
