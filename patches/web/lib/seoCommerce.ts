import type {Row} from './seoAnalysis'
// Public collection handles independently verified against Online Store.
// Never infer sales or stock for an entry absent from the connected app.
// Any live path or newer redirect overrides this limited historical snapshot.
const verifiedStorefront:Record<string,string>={
 "bathroom-toilet-accessories": "Аксесоари за баня и тоалетна",
 "frames-and-pictures": "Картини",
 "mirrors": "Огледала",
 "mugs": "Чаши",
 "decoration-kids": "Декорация и съхранение",
 "childrens-light": "Детско осветление",
 "textilesforchildren": "Текстил за деца",
 "kids-furniture": "Детски мебели",
 "bedside-tables": "Нощни шкафчета",
 "bedding-sets": "Комплекти спално бельо",
 "шалтета-и-кувертюри": "Покривала, шалтета и кувертюри",
 "wall-decor-panels": "Декоративни панели",
 "scented-candles": "Ароматни свещи",
 "floor-chair-cushions": "Възглавници за под и столове",
 "tables-desks": "Маси и бюра",
 "skrinove-i-chekmedzheta": "Скринове и чекмеджета",
 "furniture": "Мебели",
 "storage-baskets": "Кошници за съхранение",
 "home-decoration": "Декорация",
 "indoor-rugs": "Интериорни килими",
 "trees-plants": "Дървета и растения",
 "статуетки-и-фигури": "Статуетки и фигури",
 "рамки": "Рамки",
 "christmas-trees": "Коледни елхи",
 "trapezni-gradinski-masi": "Трапезни градински маси",
 "stolove-kresla-pejki": "Столове, Кресла, Пейки",
 "градинска-мебел": "Градинска мебел",
 "градинска-кухня": "Градинска кухня",
 "възглавници-за-градина": "Възглавници за градина",
 "столове-за-градина": "Столове за градина",
 "пейки-за-градина": "Пейки за градина",
 "decor": "Декор",
 "gradina": "Градина",
 "cutlery": "Прибори за хранене",
 "games-toys-category": "Игри и играчки",
 "poufs-stools": "Пуфове и табуретки",
 "shkafove-i-byufeti-category": "Шкафове и бюфети",
 "kutii-za-sahranenie": "Кутии за съхранение",
 "osvetitelni-tela-za-tavan-i-stena-category": "Осветителни тела за таван и стена",
 "tanki-blekaut-termo-zavesi-selection": "Тънки / блекаут / термо завеси",
 "odeyala-category": "Одеяла и пледове",
 "gradinski-chadari-i-sennitsi-category": "Градински чадъри и сенници",
 "dozatori-burkancheta-i-kuhnenski-kolichki-selection": "Дозатори и бурканчета",
 "sahranenie-i-garderob-category": "Съхранение и гардероб",
 "koleda-selection": "Коледа",
 "legla-shkafove-biblioteki-i-noshtni-shkafcheta-selection": "Легла, шкафове, библиотеки и нощни шкафчета",
 "drugi-detski-dekoratsii-i-kutii-selection": "Други детски декорации и кутии",
 "настолни-лампи": "Настолни лампи",
 "kitchen-tools-sets": "Кухненски инструменти и комплекти",
 "garderobi-i-antre": "Гардероби и антре"
}

type Sales={net:number;orders:number}
type Category={title:string;sample:number;stock:number;sales:Record<string,Sales>}
type Shop={redirects?:Record<string,string>;redirectSource?:string;indexComplete?:boolean;catalogSize?:number;categories:Record<string,Category>;status:string;totals:Record<string,Sales>;unmapped:number}
type Entry={path:string;sessions:number;purchases:number;revenue:number}
type Analytics={fallback?:boolean;shared?:boolean;id:string;rows:Entry[];limited:boolean}
type DataStream={webStreamData?:{defaultUri?:string}}
type Account={propertySummaries?:{property:string;displayName:string}[]}

async function google(bearer:string,url:string,body?:object){
 const r=await fetch(url,{headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(20000),...(body?{method:'POST',body:JSON.stringify(body)}:{})})
 if(!r.ok)throw Error('GA4 '+r.status)
 return r.json()
}
export async function discover(bearer:string){
 const base='https://analyticsadmin.googleapis.com/v1beta/'
 const properties=new Map<string,string>()
 let page=''
 do{
 const result=await google(bearer,base+'accountSummaries?pageSize=200&pageToken='+encodeURIComponent(page))
 for(const a of (result.accountSummaries||[]) as Account[])for(const p of a.propertySummaries||[]){
 if(/^properties\/\d+$/.test(p.property))properties.set(p.property,p.displayName)
 }
 page=result.nextPageToken||''
 }while(page)
 const matches:Record<string,string[]>={}
 for(const [property,name] of properties){
 if(properties.size>15&&!/homesector|home sector/i.test(name))continue
 const result=await google(bearer,base+property+'/dataStreams?pageSize=200')
 for(const d of (result.dataStreams||[]) as DataStream[]){
 const uri=d.webStreamData?.defaultUri
 if(!uri)continue
 let host=''
 try{host=new URL(uri).hostname.replace(/^www\./,'')}catch{continue}
 const m=/^homesector\.(bg|gr|ro|hu)$/.exec(host)?.[1]
 if(!m)continue
 const list=matches[m]??=[],id=property.split('/')[1]
 if(!list.includes(id))list.push(id)
 }}
 return matches
}
export async function analytics(bearer:string,m:string,startDate:string,endDate:string){
 const mapping=await discover(bearer)
 const direct=mapping[m]||[]
 const ids=direct.length?direct:Array.from(new Set(Object.values(mapping).flat()))
 const hosts=['homesector.'+m,'www.homesector.'+m]
 let selected=ids
 // A shared GA4 property can collect several domains. Require positive
 // host-specific evidence for any inferred mapping and never sum properties.
 if(!direct.length||ids.length>1){
 const matches=await Promise.all(ids.map(async candidate=>{
 const res=await google(bearer,'https://analyticsdata.googleapis.com/v1beta/properties/'+candidate+':runReport',{
 dateRanges:[{startDate,endDate}],dimensions:[{name:'hostName'}],metrics:[{name:'sessions'}],
 dimensionFilter:{filter:{fieldName:'hostName',inListFilter:{values:hosts}}}})
 return (res.rows||[]).some((r:{dimensionValues:{value:string}[];metricValues:{value:string}[]})=>hosts.includes(r.dimensionValues[0].value)&&Number(r.metricValues[0].value)>0)?candidate:null
 }))
 selected=matches.filter((id):id is string=>!!id)
 }
 if(selected.length!==1)throw Error(selected.length?'ambiguous':'stream')
 const primary=await readOrganic(bearer,selected[0],hosts,startDate,endDate)
 if(!direct.length||primary.rows.some(x=>x.sessions>0||x.purchases>0||x.revenue!==0))return {...primary,shared:!direct.length}
 // A dedicated stream may be defined but inactive. Only use an alternative
 // when one other Homesector property has organic sessions on the exact host.
 const alternatives=Array.from(new Set(Object.values(mapping).flat())).filter(id=>id!==selected[0])
 const other=(await Promise.all(alternatives.map(id=>readOrganic(bearer,id,hosts,startDate,endDate)))).filter(a=>a.rows.some(x=>x.sessions>0))
 if(other.length>1)throw Error('ambiguous')
 return other.length?{...other[0],shared:true,fallback:true}:primary
}
async function readOrganic(bearer:string,id:string,hosts:string[],startDate:string,endDate:string){
 const rows:Entry[]=[]
 let limited=false
 const exact=(fieldName:string,value:string)=>({filter:{fieldName,stringFilter:{matchType:'EXACT',value}}})
 for(let offset=0;offset<100000;offset+=10000){
 const response=await google(bearer,'https://analyticsdata.googleapis.com/v1beta/properties/'+id+':runReport',{
 dateRanges:[{startDate,endDate}],currencyCode:'EUR',
 dimensions:[{name:'landingPage'}],metrics:['sessions','ecommercePurchases','purchaseRevenue'].map(name=>({name})),
 dimensionFilter:{andGroup:{expressions:[
 {filter:{fieldName:'hostName',inListFilter:{values:hosts}}},
 exact('sessionSource','google'),exact('sessionMedium','organic')]}},
 orderBys:[{dimension:{dimensionName:'landingPage'}}],limit:'10000',offset:String(offset)})
 if(response.metadata?.subjectToThresholding||response.metadata?.dataLossFromOtherRow||response.metadata?.samplingMetadatas?.length)limited=true
 for(const x of response.rows||[]){
 const [sessions,purchases,revenue]=x.metricValues.map((v:{value:string})=>Number(v.value))
 rows.push({path:x.dimensionValues[0].value,sessions,purchases,revenue})
 }
 if(rows.length>=(response.rowCount||0))return {rows,limited,id}
 }
 throw Error('limit')
}
export async function commerce(end:string,m:string,pages:Row[]):Promise<Shop>{
 const base=process.env.HUB_WORKER_URL?.replace(/\/$/,''),token=process.env.HUB_WORKER_TOKEN
 if(!base||!token)throw Error('worker')
 const handles=Array.from(new Set(pages.map(r=>handle(r.keys[0],m)).filter(Boolean))).slice(0,1000)
 const res=await fetch(base+'/seo/categories',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({end,handles}),cache:'no-store',signal:AbortSignal.timeout(90000)})
 if(!res.ok)throw Error('worker '+res.status)
 return res.json()
}
function handle(url:string,m:string){
 try{
 const u=new URL(url,'https://homesector.'+m)
 if(u.hostname.replace(/^www\./,'')!=='homesector.'+m)return ''
 const match=/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?collections\/([^/]+)\/?$/i.exec(u.pathname)
 const key=match?decodeURIComponent(match[1]).normalize('NFC').toLowerCase():''
 return /^[\p{L}\p{N}_-]+$/u.test(key)?key:''
 }catch{return ''}
}
const round=(v:number)=>Math.round(v*100)/100
export function rank(m:string,pages:Row[],pairs:Row[],ga:Analytics|null,shop:Shop|null,errors:string[]){
 const catalog=new Map(Object.entries(shop?.categories||{}).map(([h,v])=>[h.normalize('NFC').toLowerCase(),v]))
 const links=new Map(Object.entries(shop?.redirects||{}))
 // Verified storefront redirects. Keep non-collection paths out of sales joins.
 const infoPages=new Map<string,string>([
 ['babyliss','/pages/marki-i-zapitvania'],['bosch','/pages/marki-i-zapitvania'],
 ['remington','/pages/marki-i-zapitvania'],['tefal','/collections/vendors?q=Tefal'],
 ['brochure-products','/pages/aktualni-predlozhenia'],['разпродажба','/pages/aktualni-predlozhenia']
 ])
 if(shop?.redirectSource==='verified'){
 if(!links.has('нова-колекция'))links.set('нова-колекция','new-2026')
 if(!links.has('капаци-за-тенджери-и-тигани'))links.set('капаци-за-тенджери-и-тигани','cookware-bakeware-auto')
 }
 const supplemental=new Map<string,string>()
 if(shop&&shop.redirectSource)for(const [h,title] of Object.entries(verifiedStorefront)){
 if(!catalog.has(h)&&!links.has(h))supplemental.set(h,title)
 }
 const known=(h:string)=>catalog.has(h)||supplemental.has(h)
 const resolved=new Map<string,string>()
 const exceptions=new Map<string,string>()
 function lookup(url:string){
 const key=handle(url,m)
 if(!key||key==='all'||key==='allproducts')return ''
 if(resolved.has(key))return resolved.get(key)!
 let h=key
 const seen=new Set<string>()
 while(!known(h)&&links.has(h)&&!seen.has(h)&&seen.size<16){
 seen.add(h);h=links.get(h)!
 }
 if(known(h)&&h!=='all'&&h!=='allproducts'){
 resolved.set(key,h)
 return h
 }
 const general=h==='all'||h==='allproducts'
 const reason=general?'Общ каталог':seen.has(h)?'Цикъл':seen.size?'Липсва цел':infoPages.has(key)?'Пренасочен адрес':'Свери URL'
 exceptions.set(key,reason)
 return key
 }
 const source=new Map<string,{clicks:number;impressions:number;pos:number;chance:number;sessions:number;purchases:number;revenue:number;query:string;top:number}>()
 function slot(h:string){
 if(!source.has(h))source.set(h,{clicks:0,impressions:0,pos:0,chance:0,sessions:0,purchases:0,revenue:0,query:'',top:0})
 return source.get(h)!
 }
 for(const r of pages){
 const h=lookup(r.keys[0]);if(!h)continue
 const a=slot(h);a.clicks+=r.clicks;a.impressions+=r.impressions;a.pos+=r.impressions*(r.position||0)
 }
 for(const r of pairs){
 const q=r.keys[0],p=r.position||0
 if(p<4||p>15||/home[ .-]*sector|хоум[ .-]*сектор/i.test(q))continue
 const h=lookup(r.keys[1]);if(!h)continue
 const a=slot(h);a.chance+=r.impressions
 if(a.top<r.impressions){a.top=r.impressions;a.query=q}
 }
 for(const r of ga?.rows||[]){
 const h=lookup(r.path);if(!h)continue
 const a=slot(h);a.sessions+=r.sessions;a.purchases+=r.purchases;a.revenue+=r.revenue
 }
 const hasSales=shop?.status==='ok'||shop?.status==='demand'
 const aliases=new Map<string,string[]>()
 for(const [from,to] of resolved)if(from!==to)aliases.set(to,[...(aliases.get(to)||[]),from])
 const rows=Array.from(source,([handle,a])=>{
 const c=catalog.get(handle),s=c?.sales[m]
 const net=hasSales&&c?s?.net??0:null,orders=hasSales&&c?s?.orders??0:null
 return {handle,redirectTo:exceptions.get(handle)==='Пренасочен адрес'?infoPages.get(handle):undefined,aliases:aliases.get(handle)||[],issue:exceptions.get(handle),verified:supplemental.has(handle),title:c?.title||supplemental.get(handle)||handle,clicks:a.clicks,impressions:a.impressions,position:a.impressions?round(a.pos/a.impressions):null,
 chance:a.chance,query:a.query,sessions:ga?a.sessions:null,purchases:ga?a.purchases:null,revenue:ga?round(a.revenue):null,
 net,orders,stock:c?.sample?c.stock+'/'+c.sample:'—',score:0,action:''}
 }).filter(r=>r.handle!=='all'&&r.handle!=='allproducts'&&(r.impressions||r.sessions||r.chance))
 const best=(f:(r:typeof rows[number])=>number)=>Math.max(1,...rows.filter(r=>!shop||!r.issue).map(f))
 const imp=best(r=>r.chance),traffic=best(r=>r.sessions||0),rev=best(r=>r.revenue||0),sales=best(r=>r.net||0)
 const scale=(value:number,max:number)=>Math.log1p(Math.max(0,value))/Math.log1p(max)
 for(const r of rows){
 const demand=scale(r.chance,imp),commercial=scale(r.net||0,sales)
 r.score=round(45*demand+15*scale(r.sessions||0,traffic)+20*scale(r.revenue||0,rev)+20*commercial)
 if(r.issue&&shop){r.score=0;r.action=r.issue;continue}
 r.action=r.verified?'Провери наличност':!catalog.has(r.handle)?'Свери URL':r.stock.startsWith('0/')?'Провери наличност':r.chance>0&&r.position!==null&&r.position<=5?'Подобри CTR':r.chance>0?'Подсили категорията':(r.sessions||0)>20&&!r.purchases?'Провери конверсията':'Наблюдавай'
 }
 rows.sort((a,b)=>b.score-a.score||b.impressions-a.impressions)
 if(shop&&!hasSales)errors.push('Shopify · недостъпни продажби ('+shop.status+')')
 const redirected=Array.from(resolved).filter(([a,b])=>a!==b).length
 return {rows,errors,otherDestinations:rows.filter(r=>r.redirectTo).length,redirected,redirectSource:shop?.redirectSource,indexComplete:shop?.indexComplete,
 inputCount:resolved.size+exceptions.size,linkedCount:resolved.size,catalogSize:shop?.catalogSize,id:ga?.id,fallback:ga?.fallback,shared:ga?.shared,limited:ga?.limited,gaSessions:ga?.rows.reduce((n,x)=>n+x.sessions,0),
 gaPurchases:ga?.rows.reduce((n,x)=>n+x.purchases,0),gaRevenue:ga?round(ga.rows.reduce((n,x)=>n+x.revenue,0)):null,
 shopTotal:hasSales?shop?.totals[m]??{net:0,orders:0}:null,kind:shop?.status,unmapped:shop?.unmapped,supplementCount:rows.filter(r=>r.verified).length,matched:rows.filter(r=>known(r.handle)).length}
}
