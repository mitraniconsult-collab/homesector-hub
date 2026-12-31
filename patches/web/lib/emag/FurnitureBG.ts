// Only resolve facts to spelling already supplied by this category's schema.
const family=new Set(["1544","1545","1538","2997","1533","1532","1523","1525","3241","3023","4324","1540","3688","1522","1543","2991","1542","3493","3514"]);
const key=(x:string)=>x.normalize("NFC").toLowerCase().replace(/\s+/gu," ").trim().replace(/[:：.]$/u,"").trim();
function pick(values:string[],...terms:string[]){
 for(const t of terms){const hit=values.find(o=>key(o)===key(t));if(hit)return hit}
}
export function furnitureAlias(category:string,id:number,name:string,raw:string,options:string[]):string|undefined{
 if(category==="3514"&&id===7961&&key(name)==="тип цокъл"){
  if(/^e14\s*\(ses\)$/u.test(key(raw)))return pick(options,"E14");
  if(/^e27\s*\(es\)$/u.test(key(raw)))return pick(options,"E27");
 }
 if(!family.has(category)||![6372,7037,7094].includes(id)||!key(name).startsWith("материал"))return;
 const v=key(raw);
 if(category==="1533"&&/^масивно (?:дърво манго|манго дърво)(?: с акрилова лакова покритие)?$/u.test(v))return pick(options,"Масивно дърво","Дърво");
 if(/^(?:мдф|mdf)(?: e1)? с (?:high gloss лаково покритие|матово покритие|хартиен фурнир(?: в мраморен ефект|, полиуретаново покритие)?|покритие с ефект на травертин)$/u.test(v))return pick(options,"MDF");
 if(category==="1525"&&v==="pet")return pick(options,"PET","Пластмаса");
 if(category==="4324"&&v==="pu пяна")return pick(options,"Полиуретан");
 if(category==="4324"&&v==="бор")return pick(options,"Дърво");
 if(category==="1538"&&v==="травертин")return pick(options,"Камък");
 if(/^(?:мдф|mdf)(?: (?:клас )?e1| \(e1\))?(?:, дебелина \d+(?:[.,]\d+)? (?:мм|mm))?$/u.test(v))return pick(options,"MDF","МДФ");
 if(/^(?:пдч|агломерат|aggloméré)(?: (?:клас )?e1)?$/u.test(v))return pick(options,"ПДЧ");
 if(/^(?:масивно )?(?:мангово дърво|манго дърво|дърво манго|дърво от манго)$/u.test(v))return pick(options,"Мангово дърво","Дърво от манго","Дърво");
 if(/^(?:акация|тек|тиково дърво|борова дървесина|хевея|букова дървесина|евкалипт)$/u.test(v))return pick(options,v,"Дърво");
 if(/^(стомана|алуминий|метал) с (?:антикорозионно|епоксидно|прахово) покритие(?: против корозия)?$/u.test(v))return pick(options,v.split(" ")[0]);
 if(category==="4324"&&/^mdf(?: e1)? с (?:текстилно покритие|букле текстил|тапицерия от еко кожа и лен)$/u.test(v))return pick(options,"MDF","МДФ");
}
export function furnitureBG(category:string,id:number,name:string,title:string,description:string,options:string[]):string|undefined{
 if(!family.has(category)||!options.length||/<details\b/iu.test(description))return;
 const f=key(name),head=key(title);
 const lines=description.replace(/<\/(?:p|li|div|tr|h[1-6])>|<br[^>]*>/gi,"\n").replace(/<[^>]*>/g," ").replace(/&nbsp;|\u00a0/g," ").split(/[\n|;•]/u).map(key).map(l=>l.replace(/^технически характеристики:\s*/u,"")).filter(Boolean);
 const body=lines.join(" "),both=head+" "+body;
 const one=(...terms:string[])=>pick(options,...terms);
 const kit=/комплект|сет от|според варианта|различни размери|различни модели/u.test(head);
 if(category==="3493"){
  if(kit||/^сет |за врата|върху врата/u.test(head)||!/огледало/u.test(head))return;
  if(id===7219&&f==="тип монтиране"){
   const floor=/(?:правостоящ[ао]|свободностоящо|подово) (?:led )?огледало|поставяне на пода/u.test(both);
   const wall=/стенно (?:led )?огледало|стенен монтаж|(?:монтаж|окачване|окачва) на стена/u.test(both)&&!/без (?:нужда от )?монтаж на стена|не е подходящо за (?:монтаж|окачване)/u.test(both);
   if(floor!==wall)return one(floor?"Под":"За стена");
  }
  if(id===6160&&f==="тип"){
   if(/не е с |без (?:[а-яa-z]+ ){1,3}рамка|опционалн|възможност за рамка/u.test(both))return;
   const bare=/без рамка|безрамково/u.test(both);
   const frame=/(?:материал|цвят) на рамката:|(?:^| )рамка: |с (?:[а-яa-z]+ ){0,2}рамка(?:[ ,.]|$)|рамка от |рамката (?:е|на) /u.test(both);
   if(bare!==frame)return one(bare?"Без рамка":"С рамка");
  }
  if(id===8163&&f==="тип огледало"&&!/плексиглас|акрил|опушено|кристално|стъклена рамка/u.test(both)&&/висококачествено стъкло|огледално стъкло|огледало от стъкло/u.test(both))return one("Стъкло");
  return;
 }
 if(category==="3514"){
  if(kit||!/лампа(?: |$)/u.test(head))return;
  if(id===5704&&f==="тип продукт"){
   if(/^нощна /u.test(head))return one("Нощна лампа");
   if(/^настолна /u.test(head))return one("Настолна лампа");
   if(/^(?:памучна |градинска |led |лед |неонова |лава )*лампа /u.test(head))return one("Лампа");
  }
  if(id===7961&&f==="тип цокъл"){
   if(/без цокъл|не е (?:с|за) цокъл|адаптер за цокъл|(?:без|няма|не е с) вграден|(?:e|gu?|gx)\d+ *(?:или|и|[,/]) *(?:e|gu?|gx)\d+/u.test(both))return;
   const sockets=new Set([...both.matchAll(/(?:^| )(?:цокъл|фасунга):? ((?:e|gu?|gx)\d+(?:\.\d+)?)(?=$|[, .)])/gu)].map(m=>m[1]));
   if(/вграден(?:а|о|и)? led (?:осветление|диод|модул|източник)/u.test(both))sockets.add("Вграден LED");
   if(sockets.size===1)return one([...sockets][0]);
  }
  if(id!==6779)return;
 }
 if(category==="1543"&&!kit&&id===5704&&f==="тип продукт"){
  if(/^резервно платно за чадър /u.test(head))return one("Аксесоари");
  if(/^(?:парасол|(?:градински |(?:прав )?накланящ се )?чадър)(?: |,|$)/u.test(head))return one("Чадър");
 }
 if(category==="2991"&&!kit&&id===5704&&f==="тип продукт"){
  const sofa=/(?:^| )диван(?: |,|$)/u.test(head);
  const chair=/(?:^| )(?:фотьойл|кресло)(?: |,|$)/u.test(head);
  if(sofa===chair||/калъф|възглавниц|за (?:диван|фотьойл|кресло)/u.test(head))return;
  return one(sofa?"Диван":"Фотьойл");
 }
 if(category==="1542"&&id===5704&&f==="тип продукт"&&/^градински комплект маса и \d+ стола /u.test(head))return one("Комплект маса и столове");
 if((category==="2991"&&id===7069&&f==="брой места"&&!kit)||(category==="1542"&&id===8396&&f==="брой хора")){
  if(/(?:до|от) \d+ (?:места|души)|\d\s*(?:[-–/]|или|и|до)\s*\d|според варианта/u.test(head))return;
  const counts=new Set([...head.matchAll(/(?:^| )(\d+|две|три) (?:седящи )?(?:места|души)(?=$|[, ])/gu)].map(m=>m[1]==="две"?"2":m[1]==="три"?"3":m[1]));
  if(counts.size===1)return one([...counts][0]);
 }
 if(category==="1544"&&!kit&&id===5704&&f==="тип продукт"){
  if(/двоен (?:алуминиев )?шезлонг/u.test(head))return one("Двоен шезлонг");
  if(/двойн|тип шезлонг/u.test(head))return;
  if(/люлеещ стол/u.test(head))return one("Люлеещ стол");
  if(/стол с табуретка/u.test(head))return one("Стол с табуретка");
  if(/(?:^| )шезлонг(?: |,|$)/u.test(head))return one("Шезлонг");
  if(/(?:^| )стол(?: |,|$)/u.test(head))return one("Стол");
 }
 if(category==="1545"&&id===8489&&f==="тип маса"){
  if(/не е |не са /u.test(both))return;
  const extend=/^(?:.* )?разтегателна /u.test(head);
  const fold=/(?:^| )сгъваема /u.test(head);
  const fixed=/(?:^| )фиксирана (?:конструкция|маса)/u.test(both);
  if([extend,fold,fixed].filter(Boolean).length!==1)return;
  if(extend&&!/сгъва/u.test(body))return one("Разтегателна");
  if(fold&&!/разтега|удължав/u.test(body))return one("Сгъваема");
  if(fixed&&!/разтега|сгъва|удължав/u.test(both))return one("Фиксирана");
 }
 if(category==="1523"&&/^тв шкаф /u.test(head)){
  if(id===5704&&f==="тип продукт")return one("ТВ шкаф","Шкаф за телевизор","Шкаф за TV","Шкаф за ТВ");
  if(id===5216&&!kit&&f==="съдържание на комплекта")return one("1 x TV шкаф");
 }
 if(category==="3241"&&id===5704&&f==="тип продукт"){
  if(/^детски шкаф /u.test(head))return one("Шкаф");
  if(/^детска тоалетка /u.test(head))return one("Тоалетка");
  if(/^детски сгъваем фотьойл /u.test(head))return one("Фотьойл");
 }
 if(category==="1532"&&f==="тип"&&head.startsWith("гардероб "))return one("Гардероб");
 if(category==="2997"&&f==="тип"&&!kit){
  if(/не е |не са /u.test(both))return;
  if(/бар стол/u.test(head))return one("Бар стол");
  if(/сгъваем стол/u.test(head))return one("Сгъваем");
  if(/въртящ се стол/u.test(head))return one("Въртящ");
  if(/без подлакътници/u.test(both)&&!/с подлакътници/u.test(both))return one("Без подлакътници");
  if(/с подлакътници/u.test(both)&&!/без подлакътници/u.test(both))return one("С подлакътници");
  if(/(?:^| )стол /u.test(head)&&/тапициран[аи] (?:седалка|облегалка)|тапицерия от |текстилна тапицерия/u.test(body)&&!/без тапицерия|нетапициран/u.test(body))return one("Тапициран");
 }
 if(kit||/според варианта|според модела|различни размери/u.test(body))return;
 if(category==="1525"&&f==="брой рафтове"){
  const counts=new Set([...both.matchAll(/(?:^|\s)([1-9]\d?) (?:рафта|рафтове)(?:[\s,.]|$)/gu)].map(m=>m[1]));
  for(const l of lines){
   const shelves=l.match(/^брой (?:полици|рафтове):\s*([1-9]\d?)$/u);
   if(shelves)counts.add(shelves[1]);
  }
  if(/(?:^| )два просторни рафта с максимално натоварване/u.test(body)&&!/други рафт|още |врат[аи]|допълнител|регулируем|подвиж|отделения|нива|\d+ рафт/u.test(both))counts.add("2");
  if(counts.size===1&&!/допълнителн|подвижни рафт|регулируеми рафт|до \d+ рафта/u.test(body))return one([...counts][0]);
 }
 if((id===7037&&f==="материал конструкция")||(id===7094&&f==="материал корпус")||(id===6372&&f==="материал")){
  const result=new Set<string>();
  const add=(raw:string)=>result.add(key(furnitureAlias(category,id,name,raw,options)||raw));
  if(id!==6372){
   if(category==="1538"&&id===7037&&!/различни варианти|вариант [а-я][: ]|или плот|не е с|без (?:здрава )?(?:стоманена|метална) основа|основа от |основа на /u.test(body)){
    if(/(?:^| )стоманена основа(?: |,|$)/u.test(body)&&/материали: mdf, стомана(?: |$)/u.test(body))add("Стомана");
    if(/(?:^| )здрава метална основа(?: |,|$)/u.test(body)&&/материали: (?:дървесни плоскости с хартиен фурнир|закалено стъкло), метал(?: |$)/u.test(body))add("Метал");
   }
   for(const m of body.matchAll(/(?:^|\s)(алуминиев[аият]+|стоманен[аият]+|металн[аият]+|дървен[аият]+) (?:рамка|конструкция|структура|корпус)(?:[\s.,]|$)/gu))add(m[1].startsWith("алуминиев")?"алуминий":m[1].startsWith("стоманен")?"стомана":m[1].startsWith("метал")?"метал":"дърво");
   for(const m of body.matchAll(/(?:^|\s)(?:материал на )?(?:рамка|структура|конструкция|корпус)(?:та|ът)?(?: от|:) (?:обработен )?(алуминий|стомана|метал|полипропилен|дърво|мдф|mdf)(?=$|[.,]| с покритие)/gu))add(m[1]);
   if(/стомана \(рамка\)/u.test(body))add("стомана");
   if(/конструкция от [^.,]{1,35} и (?:алуминий|дърво|метал|полипропилен|стомана)|рамка от [^.,]{1,35} и (?:алуминий|дърво|метал|полипропилен|стомана)/u.test(body))return;
  }
  if(!result.size&&!/(?:плот|крака|рамка|основа|седалка|корпус|конструкция) (?:е )?от |материал на (?:плота|краката|рамката|основата)/u.test(body)){
   for(const l of lines){
    const m=l.replace(/ тегло: .+$/u,"").match(/^материали?\s*:\s*(.+)$/u);
    if(!m)continue;
    if(category==="1538"&&/^(?:меламин|керамика|травертин|масивно дърво манго)$/u.test(m[1])){add(m[1]==="масивно дърво манго"?"Масивно дърво":m[1]);continue}
    if(category==="3023"&&/^mdf, стомана \(дръжки\)(?: детайли:|$)/u.test(m[1])){add("MDF");continue}
    if(["1525","3023"].includes(category)&&/^(?:бамбук|pet|желязо)$/u.test(m[1])){add(m[1]);continue}
    if(!/^(?:алуминий|стомана|дърво|метал|тек|акация|хевея|полипропилен|борова дървесина|mdf|мдф|пдч|агломерат|масивно манго дърво|мангово дърво|дърво от манго)(?: |$)/u.test(m[1]))return;
    add(m[1]);
   }
  }
  if(result.size!==1)return;
  if(category==="1538"){
   const diameter=head.match(/ø\s*(\d+(?:[.,]\d+)?)\s*(?:см|cm)/u);
   if(diameter&&[...body.matchAll(/(?:диаметър|ø)\s*(\d+(?:[.,]\d+)?)\s*(?:см|cm|x|×)/gu)].some(m=>Number(m[1].replace(",","."))!==Number(diameter[1].replace(",","."))))return;
  }
  const value=[...result][0];
  if(/(?:мдф|mdf)/u.test(both)&&/(?:пдч|агломерат|agglom)/u.test(both))return;
  return one(value);
 }
 const axes:Record<number,string>={6780:"ширина",6862:"дължина",6779:"височина",6876:"дълбочина"};
 if(axes[id]!==f||/в сгънато положение|размери на опаковката|размери в сгънато/u.test(body))return;
 const candidates=new Set<number>();
 const add=(n:string)=>candidates.add(Number(n.replace(",",".")));
 for(const l of lines){
  const s=l.replace(/^(?:габаритни )?размери?(?: на продукта| на артикула)?:\s*/u,"");
  if(id===6779){
   const reversed=s.match(/^\d+(?:[.,]\d+)?\s*[xх×]\s*\d+(?:[.,]\d+)?\s*[xх×]\s*(\d+(?:[.,]\d+)?)\s*(?:см|cm)\s*\((?:ш\s*[xх×]\s*д|д\s*[xх×]\s*ш)\s*[xх×]\s*в\)$/u);
   if(reversed)add(reversed[1]);
  }
  if(category==="3514"){
   const overall=s.match(/^(?:[^.,:]{0,40} )?лампа(?:та)? (?:е )?с размери ø\s*\d+(?:[.,]\d+)?\s*[xх×]\s*[вh]\.?\s*(\d+(?:[.,]\d+)?)\s*(?:см|cm)(?:$|[., ])/u);
   if(overall){
    const shade=body.match(/абажурът [^.]{0,65}височина (\d+(?:[.,]\d+)?) (?:см|cm)/u);
    if(shade&&Number(shade[1].replace(",","."))>Number(overall[1].replace(",",".")))return;
    add(overall[1]);
   }
   const lamp=s.match(/^(?:(?:ø|d\.?|д\.?|диаметър)\s*\d+(?:[.,]\d+)?\s*(?:см|cm)?\s*[xх×]\s*[hв]\.?|обща височина:?)\s*(\d+(?:[.,]\d+)?)\s*(?:см|cm)$/u);
   if(lamp)add(lamp[1]);
   const prose=s.match(/^(?:[^.,:]{0,40} )?лампа(?:та)? (?:[a-zа-я0-9]+ ){0,3}с височина (\d+(?:[.,]\d+)?) (?:см|cm)(?:$|[,. ])/u);
   if(prose)add(prose[1]);
  }
  const measure=s.match(/^(дължина|ширина|широчина|височина|дълбочина)\s*:?\s*(\d+(?:[.,]\d+)?)\s*(?:см|cm)$/u);
  if(measure&&measure[1].replace("широчина","ширина")===f)add(measure[2]);
  const dims=s.match(/^([дшlpл])\.?\s*(\d+(?:[.,]\d+)?)\s*[xх×]\s*([дшpп])\.?\s*(\d+(?:[.,]\d+)?)\s*[xх×]\s*[вh]\.?\s*(\d+(?:[.,]\d+)?)\s*(?:см|cm)(?:$|[.,] )/u);
  if(dims){
   const [,a,x,b,y,z]=dims;
   if(id===6779)add(z);
   if(a==="ш"&&b==="д"){if(id===6780)add(x);if(id===6876&&category==="2997")add(y)}
   if(a==="д"&&b==="ш"){if(id===6862)add(x);if(id===6780)add(y)}
   if(["1545","1538","4324"].includes(category)&&["l","л"].includes(a)&&["p","п","ш"].includes(b)){if(id===6862)add(x);if(id===6780)add(y)}
  }
  if(category==="2997"&&id===6876&&/^(?:дължина|ширина) /u.test(s)){
   const d=s.match(/, дълбочина (\d+(?:[.,]\d+)?) (?:см|cm)(?:,| и обща височина|$)/u);
   if(d)add(d[1]);
  }
 }
 if(["1538","1545","4324"].includes(category)&&[6780,6862].includes(id)&&!/овалн|елипс|разтегат|диаметър на (?:основа|крак|плот)/u.test(both)){
  for(const s of [...head.split(/, /u),...lines]){
   const d=s.match(/^(?:(?:компактни )?размери?(?: на продукта)?: )?(?:ø|диаметър)\s*(\d+(?:[.,]\d+)?)\s*(?:см|cm)?\s*(?:[xх×]\s*[вh]?\.?\s*\d+(?:[.,]\d+)?\s*(?:см|cm)|и височина \d+(?:[.,]\d+)? см)?$/u);
   if(d&&/(?:см|cm)$/u.test(s))add(d[1]);
  }
 }
 if(candidates.size!==1)return;
 const n=[...candidates][0];
 if(category==="2997"&&id===6876&&/\d\s*[xх×]\s*\d/u.test(head)&&!head.replace(/,/g,".").split(/[^\d.]+/u).includes(String(n)))return;
 if(category==="3514"&&[...head.matchAll(/,\s*(\d+(?:[.,]\d+)?)\s*(?:см|cm)(?=,|$)/gu)].some(m=>Number(m[1].replace(",","."))!==n))return;
 if(!(n>0))return;
 return options.find(o=>{const m=key(o).match(/^(\d+(?:[.,]\d+)?)\s*(см|cm|мм|mm)$/u);return !!m&&Number(m[1].replace(",","."))/(["мм","mm"].includes(m[2])?10:1)===n});
}
