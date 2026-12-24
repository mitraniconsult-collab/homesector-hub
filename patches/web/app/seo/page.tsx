'use client'
import {useEffect,useState} from 'react'
import Priorities from './Priority'
import type {rank} from '@/lib/seoCommerce'
import type {analyze} from '@/lib/seoAnalysis'
import './seo.css'
type Report=ReturnType<typeof analyze>&{priority:ReturnType<typeof rank>}
const markets=['bg','gr','ro','hu']
const names=['България','Гърция','Румъния','Унгария']
const send=async(data:object)=>{
 const r=await fetch('/api/seo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const answer=await r.json()
 if(!r.ok)throw Error(answer.error||'Проверете достъпа до хъба.')
 return answer
}
export default function SEO(){
 const [ga,setGA]=useState(false)
 const [connected,setConnected]=useState<boolean|null>(null),[date,setDate]=useState(''),[setup,setSetup]=useState(false),[error,setError]=useState('')
 const [market,select]=useState('bg'),[reports,save]=useState<Record<string,Report>>({}),[busy,setBusy]=useState(''),[page,setPage]=useState(0),[section,choose]=useState(0)
 useEffect(()=>{fetch('/api/seo',{cache:'no-store'}).then(async r=>{
 const x=await r.json();if(!r.ok)throw Error()
 setConnected(x.connected);setGA(x.ga);setDate(x.end)
 const status=new URLSearchParams(location.search).get('status')
 if(status&&status!=='connected')setError(status==='domains'?'Изберете профил с достъп до четирите домейна.':status==='temporary'?'Google даде временен достъп. Проверете статуса Production.':'Неуспешно свързване с Google. Проверете клиента и разрешенията.')
 }).catch(()=>setError('Проверете входа в хъба и хранилището.'))},[])
 async function run(list:string[]){
 setError('');setPage(0)
 for(const m of list){
 setBusy(m)
 save(prev=>{const x={...prev};delete x[m];return x})
 try{const r=await send({market:m,end:date});save(prev=>({...prev,[m]:r}))}
 catch(e){setError(old=>old+' '+m.toUpperCase()+' · '+(e instanceof Error?e.message:'Грешка'))}
 }
 setBusy('')
 }
 const r=reports[market],s=r?.sections[section]
 return <div className="seoHub">
 <small>HOMESECTOR / ОРГАНИЧНО ТЪРСЕНЕ</small>
 <h1>Google Search Console</h1>
 <p>{connected===null?'Проверка…':connected?'Свързано · Само четене':'Не е свързано'} {connected&&<button onClick={()=>setSetup(!setup)}>Настройки</button>}</p>
 {error&&<p role="alert">{error}</p>}
 {(connected===false||setup)&&<form onSubmit={async e=>{
 e.preventDefault();const f=e.currentTarget,fields=new FormData(f)
 try{const x=await send({action:'authorize',id:fields.get('id'),secret:fields.get('secret')});f.reset();location.assign(x.url)}
 catch{setError('Проверете идентификатора и тайната на уеб клиента.') }
 }}>
 <h2>Връзка с Google</h2><p>Уеб клиент в Production с адрес за връщане <code>https://hub.homesector.bg/api/seo/callback</code>. Изберете профил с достъп до четирите домейна.</p>
 <label>Client ID<input required name="id" autoComplete="off"/></label>
 <label>Client secret<input type="password" name="secret" required autoComplete="new-password"/></label>
 <button className="go">Свържи с Google</button>
 </form>}
 {connected&&<>
 <div className="seoBar"><b>GA4 · {ga?'Свързано':'Не е свързано'}</b><button disabled={!!busy} onClick={async()=>{try{const x=await send({action:'analytics'});location.assign(x.url)}catch{setError('Неуспешна връзка с Analytics.')}}}>{ga?'Поднови GA4':'Свържи GA4'}</button> Shopify · проверка при анализ</div>
 <div className="seoBar"><label>Край на периода <input type="date" disabled={!!busy} min="2026-12-08" value={date} onChange={e=>{setDate(e.target.value);save({})}}/></label>
 <button disabled={!!busy} onClick={()=>run([market])}>Обнови {market.toUpperCase()}</button>
 <button className="go" disabled={!!busy} onClick={()=>run(markets)}>{busy?'Извличане · '+busy.toUpperCase():'Анализ на 4 пазара'}</button></div>
 <div className="seoMarkets">{markets.map((m,i)=><button key={m} aria-pressed={m===market} onClick={()=>{select(m);setPage(0)}}>{names[i]}<strong>{reports[m]?.total.clicks??'—'}</strong>клика · 28 дни</button>)}</div>
 {r&&s&&<>
 <Priorities key={market+date} data={r.priority} market={market}/>
 <p>{r.total.impressions.toLocaleString('bg')} импресии · {r.days}/28 дни с окончателни данни до {r.end}. Google предоставя водещите редове и може да скрива редки заявки.</p>
 <div className="seoBar">{r.sections.map((a,i)=><button key={i} aria-pressed={section===i} onClick={()=>{choose(i);setPage(0)}}>{i+1}. {a.name}</button>)}</div>
 <h2>{s.name} · {s.rows.length}</h2><p>{s.note}</p>
 <div className="seoGrid"><table><thead><tr>{s.cols.map((c,i)=><th key={i}>{c}</th>)}</tr></thead><tbody>{s.rows.slice(page*30,page*30+30).map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div>
 {!s.rows.length&&<p>Няма върнати редове по тези критерии.</p>}
 <div className="seoBar"><button disabled={!page} onClick={()=>setPage(page-1)}>Назад</button>{page+1} / {Math.max(1,Math.ceil(s.rows.length/30))}<button disabled={(page+1)*30>=s.rows.length} onClick={()=>setPage(page+1)}>Напред</button>
 <button onClick={()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(reports)],{type:'application/json'}));a.download='Homesector-SEO-'+date+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}}>Изтегли готовите отчети</button></div>
 </>}</>}
 </div>
}
