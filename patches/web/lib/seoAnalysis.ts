export type Row={keys:string[];clicks:number;impressions:number;position?:number;ctr?:number}
type Table=(string|number)[][]
export type Section={name:string;note:string;cols:string[];rows:Table}
export const shift=(d:string,n:number)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
export function specs(end:string):[string,string,string,boolean?][]{
 const d=(n:number)=>shift(end,n)
 return [['query',d(-27),end],['page',d(-27),end],['page',d(-55),d(-28)],['query page',d(-27),end],['query page',d(-55),d(-28)],
 ['page',d(-90),d(-61),true],['page',d(-60),d(-30),true],['page',d(-29),end,true],['page',d(-27),end,true],
 ['page country device','2026-10-27','2026-11-09'],['page country device','2026-11-25','2026-12-08'],['date',d(-27),end]]
}
const rnd=(n:number)=>Math.round(n*100)/100
const ctr=(r:Row)=>r.impressions?r.clicks/r.impressions:0
function sum(rows:Row[]){
 let c=0,i=0,p=0
 for(const r of rows){c+=r.clicks;i+=r.impressions;p+=r.impressions*(r.position||0)}
 return {clicks:c,impressions:i,position:i?p/i:0,keys:[]}
}
function group(rows:Row[],key:(r:Row)=>string){
 const map=new Map<string,Row[]>()
 for(const r of rows){const k=key(r);if(!map.has(k))map.set(k,[]);map.get(k)!.push(r)}
 return map
}
const index=(rs:Row[])=>new Map(rs.map(r=>[r.keys[0],r]))
const pos=(r:Row)=>Math.round(r.position||0)
function path(url:string){try{return decodeURI(new URL(url).pathname)}catch{return url}}
const brand=(q:string)=>/home[ .-]*sector|хоум[ .-]*сектор/i.test(q)
const sorted=(rows:Table,k:number,dir=1)=>rows.sort((a,b)=>dir*(Number(a[k])-Number(b[k])))
function benchmark(rs:Row[],r:Row,n:number){
 const peers=rs.filter(x=>x!==r&&pos(x)===n)
 const total=sum(peers)
 return total.impressions?ctr(total):null
}
function titles(m:string,q:string){
 const key=q.slice(0,1).toUpperCase()+q.slice(1)
 return ({bg:[key+' | Homesector',key+' – модели и цени',key+' – вижте колекцията | Homesector'],gr:[key+' | Homesector',key+' – σχέδια και τιμές',key+' – δείτε τη συλλογή | Homesector'],ro:[key+' | Homesector',key+' – modele și prețuri',key+' – descoperă colecția | Homesector'],hu:[key+' | Homesector',key+' – modellek és árak',key+' – nézd meg a kínálatot | Homesector']} as Record<string,string[]>)[m]
}
export function analyze(m:string,data:Row[][],end:string){
 const [queries,now,old,qp,prev,first,second,third,ai,before,after,dates]=data
 const sections:Section[]=[]
 function add(name:string,note:string,cols:string,rows:Table){sections.push({name,note,cols:cols.split('|'),rows})}
 const benchQ=queries.filter(r=>!brand(r.keys[0]))
 const opportunities:Table=[]
 const byQuery=group(qp,r=>r.keys[0]),prior=group(prev,r=>r.keys[0]),byPage=group(qp,r=>r.keys[1])
 const best=(rs:Row[])=>[...rs].sort((a,b)=>b.impressions-a.impressions||b.clicks-a.clicks)[0]
 const target=ctr(sum(benchQ.filter(r=>pos(r)>=1&&pos(r)<=3)))
 for(const q of queries){
 if(q.position!<4||q.position!>15)continue
 const gain=Math.max(0,Math.round(target*q.impressions-q.clicks))
 opportunities.push([q.keys[0],q.impressions,q.clicks,rnd(q.position!),rnd(100*ctr(q)),gain,best(byQuery.get(q.keys[0])||[])?.keys[1]||'—'])
 }
 add('Потенциал на търсенията','Позиции 4–15. Първо над 1 000 импресии, после останалите. Сценарий при CTR '+rnd(target*100)+'% за небрандови заявки в топ 3 по ръчна класификация.','Заявка|Импр.|Кликове|Позиция|CTR %|Доп. кликове|URL',opportunities.sort((a,b)=>Number(+b[1]>1000)-Number(+a[1]>1000)||+b[5]-+a[5]))
 const current=index(now),loss:Table=[]
 for(const a of old){
 const b=current.get(a.keys[0])
 if(!b||a.clicks<=b.clicks)continue
 const volume=(b.impressions-a.impressions)*ctr(a),rate=b.clicks-a.clicks-volume
 loss.push([a.keys[0],a.clicks,b.clicks,b.clicks-a.clicks,a.impressions,b.impressions,rnd(100*ctr(a)),rnd(100*ctr(b)),rnd(a.position!),rnd(b.position!),volume<rate?'Импресии':'CTR',rnd(volume),rnd(rate)])
 }
 add('Спад по страници','До 50 URL, отчетени и в двата периода. Ефект на обема при стария CTR и остатъчен ефект на CTR. Позицията е отделен сигнал. Липсващи с предишни кликове: '+old.filter(a=>a.clicks&&!current.has(a.keys[0])).length+'.','URL|Преди|Сега|Δ|Импр. 1|Импр. 2|CTR 1 %|CTR 2 %|Поз. 1|Поз. 2|Водещ фактор|Δ обем|Δ CTR',sorted(loss,3).slice(0,50))
 const overlap:Table=[]
 for(const [q,rs] of byQuery){
 const order=[...rs].sort((a,b)=>b.impressions-a.impressions)
 if(order.length<2||order[1].impressions<2)continue
 const a=best(prior.get(q)||[]),b=order[0]
 const repeated=order.filter(x=>prior.get(q)?.some(y=>y.keys[1]===x.keys[1])).length>=2
 overlap.push([q,rs.length,b.keys[1],b.impressions,order[1].keys[1],order[1].impressions,a?.keys[1]||'—',!a?'—':a.keys[1]===b.keys[1]?'Не':'Да',repeated?'Да':'Не'])
 }
 add('Конкуриращи се URL','Втори URL с поне 2 импресии. Сравняваме лидерите по импресии. Няколко URL сами по себе си не доказват канибализация.','Заявка|URL брой|Лидер|Импр.|Втори|Импр.|Стар лидер|Смяна|Повторение',sorted(overlap,5,-1))
 const under:Table=[]
 for(const row of now){
 if(row.position!>5||!pos(row))continue
 const ref=benchmark(now,row,pos(row))
 if(!ref||ctr(row)>=ref)continue
 const related=byPage.get(row.keys[0])||[]
 const query=best(related.filter(r=>!brand(r.keys[0])))?.keys[0]||best(related)?.keys[0]
 under.push([row.keys[0],row.impressions,rnd(row.position!),rnd(100*ctr(row)),rnd(100*ref),query||'—',...query?titles(m,query):['—','—','—']])
 }
 add('Заглавия за преглед','Страници в топ 5 под претегления CTR на другите URL на същата закръглена позиция. Чернови по водеща видима заявка, за проверка спрямо асортимента.','URL|Импр.|Поз.|CTR %|База %|Заявка|Вариант 1|Вариант 2|Вариант 3',sorted(under,1,-1))
 const maps=[first,second,third].map(index)
 const trend:Table=[]
 for(const url of new Set([...maps[0].keys(),...maps[1].keys(),...maps[2].keys()])){
 const cells=maps.flatMap<string|number>(map=>{const r=map.get(url);return r?[r.impressions,r.clicks]:['—','—']})
 trend.push([url,...cells,typeof cells[1]==='number'&&typeof cells[5]==='number'?cells[5]-cells[1]:'—'])
 }
 add('Видимост в AI','Три поредни периода от 30, 31 и 30 дни, от '+shift(end,-90)+' до '+end+'. Тире означава липсващ ред.','URL|Импр. 1|Клик. 1|Импр. 2|Клик. 2|Импр. 3|Клик. 3|Δ клик. 3–1',trend.sort((a,b)=>(+b[5]||0)-(+a[5]||0)))
 const noClicks=ai.filter(r=>!r.clicks).sort((a,b)=>b.impressions-a.impressions)
 add('AI без кликове','Строг праг над 500 импресии за 28 дни. Най-висок отчетен брой при нула кликове: '+(noClicks[0]?.impressions??'—')+'.', 'URL|Импресии',noClicks.filter(r=>r.impressions>500).map(r=>[r.keys[0],r.impressions]))
 const shiftRows:Table=[]
 for(const [label,fn] of Object.entries({Директория:(r:Row)=>'/'+(path(r.keys[0]).split('/')[1]||''),Тип:(r:Row)=>{const u=path(r.keys[0]);return u==='/'?'Начало':u.includes('/products/')?'Продукт':u.includes('/collections/')?'Категория':u.includes('/blogs/')?'Блог':'Друго'},Устройство:(r:Row)=>r.keys[2],Държава:(r:Row)=>r.keys[1]})){
 const a=group(before,fn),b=group(after,fn)
 for(const k of new Set([...a.keys(),...b.keys()])){
 const x=sum(a.get(k)||[]),y=sum(b.get(k)||[])
 shiftRows.push([label,k,x.clicks,y.clicks,y.clicks-x.clicks,x.impressions,y.impressions,x.impressions?rnd(x.position):'—',y.impressions?rnd(y.position):'—'])
 }}
 add('Ноемврийска актуализация','27.10–09.11 спрямо 25.11–08.12. Суми по URL, липсващи групи като 0. Black Friday и декемврийската актуализация се застъпват с втория период. Няма доказана причинност.','Разрез|Група|Преди|След|Δ|Импр. 1|Импр. 2|Поз. 1|Поз. 2',sorted(shiftRows,4))
 return {m,end,days:dates.length,total:sum(dates),sections,counts:data.map(rows=>rows.length)}
}
