import {analytics,commerce,rank} from '@/lib/seoCommerce'
import {NextResponse,type NextRequest} from 'next/server'
import {markets,allowed,config,access,authorize,cookie,options} from '@/lib/searchConsole'
import {specs,shift,analyze,type Row} from '@/lib/seoAnalysis'
export const maxDuration=120
const json=(value:unknown,status=200)=>NextResponse.json(value,{status,headers:{'Cache-Control':'private, no-store'}})
function today(){
 return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Los_Angeles'}).format(new Date())
}
export async function GET(req:NextRequest){
 if(!await allowed(req))return json({},403)
 try{return json({connected:!!await config(),ga:!!await config(true),end:shift(today(),-3)})}
 catch{return json({error:'Неуспешен прочит на връзката.'},503)}
}
export async function POST(req:NextRequest){
 if(!await allowed(req))return json({},403)
 if(Number(req.headers.get('content-length'))>20000)return json({},413)
 const body=await req.json().catch(()=>null)
 if(body?.action==='analytics'){
 const c=await config()
 if(!c)return json({error:'Свържете Search Console.'},409)
 const {url,state}=await authorize(req,c.id,c.secret,true)
 const r=json({url});r.cookies.set(cookie,state,options);return r
 }
 if(body?.action==='authorize'){
 try{
 const {url,state}=await authorize(req,String(body.id).trim(),String(body.secret).trim())
 const r=json({url});r.cookies.set(cookie,state,options);return r
 }catch{return json({error:'Проверете OAuth клиента.'},400)}
 }
 const {market:m,end}=body||{}
 if(!markets.includes(m)||typeof end!=='string'||!/^202\d-\d\d-\d\d$/.test(end)||!Number.isFinite(Date.parse(end))||shift(end,0)!==end||end<'2026-12-08'||end>=today())return json({},400)
 try{
 const c=await config()
 if(!c)return json({error:'Свържете Google.'},409)
 const bearer=await access(c)
 const url='https://www.googleapis.com/webmasters/v3/sites/'+encodeURIComponent('sc-domain:homesector.'+m)+'/searchAnalytics/query'
 const datasets:Row[][]=[]
 const requests=specs(end)
 async function run(i:number){
 const [dimensions,startDate,endDate,ai]=requests[i]
 const all:Row[]=[]
 for(let startRow=0;startRow<100000;startRow+=25000){
 const response=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(30000),body:JSON.stringify({dimensions:dimensions.split(' '),startDate,endDate,dataState:'final',type:'web',...(ai?{scope:'generativeAi'}:{}),rowLimit:25000,startRow})})
 if(!response.ok)throw Error('Google '+response.status+' · '+(i+1))
 const rows:Row[]=(await response.json()).rows||[]
 all.push(...rows)
 if(rows.length<25000){datasets[i]=all;return}
 }
 throw Error('limit')
 }
 for(let i=0;i<requests.length;i+=3)await Promise.all([run(i),run(i+1),run(i+2)])
 const errors:string[]=[]
 const [ga,shop]=await Promise.all([
 (async()=>{const cfg=await config(true)
 if(!cfg){errors.push('Свържете GA4');return null}
 return analytics(await access(cfg),m,shift(end,-27),end)})().catch(e=>{
 errors.push(e.message==='stream'?'GA4 · няма поток за домейна':e.message==='ambiguous'?'GA4 · няколко профила за домейна':/^GA4 [0-9]+$/.test(e.message)?e.message:'GA4 · проверете достъпа');return null}),
 commerce(end,m,datasets[1]).catch(e=>{errors.push('Shopify · '+(/^worker [0-9]+$/.test(e.message)?e.message:'липсва отговор'));return null})])
 const report={...analyze(m,datasets,end),priority:rank(m,datasets[1],datasets[3],ga,shop,errors)}
 if(Buffer.byteLength(JSON.stringify(report))>4100000)return json({error:'Отчетът надхвърля лимита за пренос.'},413)
 return json(report)
 }catch(e){
 const s=e instanceof Error?e.message:''
 return json({error:s==='oauth'?'Подновете разрешението в Google.':s==='limit'?'Прекалено много редове.':/^Google \d+ · \d+$/.test(s)?s:'Данните не бяха извлечени. Опитайте отново.'},502)
 }
}
