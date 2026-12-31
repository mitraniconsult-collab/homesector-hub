const fold=(s:string)=>s.toLowerCase().trim().replace(/\s+/gu," ");
const pick=(vs:string[],s:string)=>vs.find(v=>fold(v)===fold(s));
export function detailAlias(id:number,name:string,raw:string,vs:string[]){
 const s=fold(raw);
 if(id===5401&&/^цвят/iu.test(name)){
  const colors:Record<string,string>={"бел":"бял","бял":"бял","черн":"черен","червен":"червен","син":"син","зелен":"зелен","розов":"розов","жълт":"жълт","лилав":"лилав","сив":"сив","бежов":"бежов","кафяв":"кафяв","оранжев":"оранжев","златист":"златист","сребрист":"сребрист"};
  for(const [stem,color] of Object.entries(colors))if(["а","о","и"].some(x=>stem+x===s))return pick(vs,color);
 }
 if(id===6372&&/^материал\s*:?$/iu.test(name)){
  const mat=s.replace(/^100\s*%\s*/u,"").replace(/\s*100\s*%$/u,"").replace(/^полипропилен\s*\(pp\)$/u,"полипропилен");
  const exact=pick(vs,mat);
  if(exact)return exact;
  // A named subtype can fall back to its parent only for a single material.
  const groups:[RegExp,string][]=[
   [/^(?:керамика (?:грес|gres|\(грес\)|\(gres\))|(?:грес|gres)(?: \(керамика\)| \(gres\))?|фаянс(?: \(керамика\))?|реактивна керамика|каменинова керамика)$/u,"Керамика"],
   [/^(?:боросиликатно|содово-варово|содалаймово|бяло|рециклирано|цветно|асорти) стъкло$/u,"Стъкло"],
   [/^бял порцелан$/u,"Порцелан"],
   [/^(?:(?:мангово|манго|акациево|борово|буково|маслиново) дърво|масивна дървесина)$/u,"Дърво"],
   [/^(?:полистирен|hips|pet(?: \(полиетилен терефталат\))?|полипропилен|поликарбонат|политетрафлуоретилен)$/u,"Пластмаса"],
   [/^(?:рециклиран полиестер|полиестер \/ рециклиран полиестер)$/u,"Полиестер"],
   [/^рециклиран памук(?: \(букле\))?$/u,"Памук"],
   [/^изкуствена козина \(3d текстура\)$/u,"Изкуствена козина"],
   [/^неръждаема стомана$/u,"Инокс"],
   [/^стомана\/метал$/u,"Метал"]
  ];
  for(const [re,value] of groups)if(re.test(mat))return pick(vs,value);
 }
}
export function detailBG(c:string,id:number,name:string,title:string,clean:string,vs:string[]){
 const t=fold(title),s=t+" "+fold(clean);
 if(/(?:^| )не (?:е |са |включва|разполага|съдържа|предлага|се )|без възможност|нерамкиран|неподходящ|по избор|продава се отделно/u.test(s))return;
 const hits=new Set<string>();
 const add=(a:string)=>hits.add(a);
 if(id===6372&&/^материал\s*:?$/iu.test(name)){
  if(["4309","4311","1585","1566"].includes(c)){
   for(const part of t.split(/,\s+/u))if(/^(?:перкал|сатен|памук|полиестер|кадифе|микрофибър|жарсе)$/u.test(part))add(part);
  }
  for(const l of clean.split(/[\n;•|]/u)){
   const x=l.match(/^\s*(?:материя|материал[и]?|състав)\s*:\s*(.+)$/iu);
   if(x)add(detailAlias(id,name,x[1],vs)||fold(x[1]));
  }
  if(/^(?:стъклена|керамична|порцеланова) ваза /u.test(t))add(t.startsWith("стък")?"стъкло":t.startsWith("кера")?"керамика":"порцелан");
 }
 if(c==="1589"&&id===5584&&/с (?:\d+ )?(?:метални )?(?:халки|капси|рингове)/u.test(s)&&!/без (?:метални )?(?:халки|капси|рингове)|перделък|ленти-уши/u.test(s))add("Халки");
 if(c==="4309"&&id===6160){
  if(/чаршаф с ластик/u.test(s))add("С ластик");
  if(/без ластик/u.test(s))add("Без ластик");
 }
 if((c==="4309"&&id===7802||["1589","1585"].includes(c)&&id===8025)&&!/(?:комплект|\d\s*[xх×]\s*\d+\s*[xх×+])/u.test(t)){
  for(const m of t.matchAll(/(?:^|[ ,])(\d+)\s*[xх×]\s*(\d+)\s*(?:cm|см)(?![\p{L}\d])/gu))add(m[1]+" x "+m[2]);
 }
 if(c==="4311"&&id===7130)for(const m of t.matchAll(/(?:^|[ ,])(\d+)\s*(?:бр\.?|(?:x|х|×)\s*калъфк)/gu))add(m[1]);
 if(c==="343"&&id===6113){
  if(/стенна (?:фото)?рамка|монтаж на стена|окачване на стена/u.test(s))add("За стена");
  if(/настолна (?:фото)?рамка|поставяне (?:върху|на) (?:бюро|маса)|със стойка/u.test(s))add("За бюро");
 }
 if(c==="1549"&&id===6113){
  if(/без рамка/u.test(s))add("Без рамка");
  if(/с (?:дървена |метална )?рамка|рамкирана картина/u.test(s))add("С рамка");
 }
 if(c==="1549"&&id===6516&&/дигитален печат|дигитално отпечатан/u.test(s))add("Дигитален печат");
 if(hits.size===1)return pick(vs,[...hits][0]);
}
