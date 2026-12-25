'use client'
import {useState} from 'react'
import type {rank} from '@/lib/seoCommerce'
type Priority=ReturnType<typeof rank>
const money=(n:number|null|undefined)=>n==null?'—':n.toLocaleString('bg-BG',{style:'currency',currency:'EUR'})
export default function Priorities({data:d,market}:{data:Priority;market:string}){
 const [term,filter]=useState(''),[sort,order]=useState('score')
 const [mode,show]=useState('all')
 const proven=(r:Priority['rows'][number])=>r.chance>0&&((r.orders||0)>0||(r.purchases||0)>0)
 const rows=d.rows.filter(r=>mode==='sales'?proven(r):mode==='check'?!!r.issue&&!r.redirectTo:mode==='other'?!!r.redirectTo:mode==='redirect'?!!r.aliases.length:true).filter(r=>(r.handle+' '+r.title+' '+r.query+' '+r.aliases.join(' ')).toLowerCase().includes(term.toLowerCase()))
 const value=(r:Priority['rows'][number])=>sort==='net'?r.net:sort==='revenue'?r.revenue:sort==='chance'?r.chance:sort==='sessions'?r.sessions:r.score
 rows.sort((a,b)=>(value(b)??-Infinity)-(value(a)??-Infinity))
 const label=d.kind==='demand'?'Артикули след отстъпки':'Нетни продажби'
 return <section className="priorities">
 <small>SEO / {market.toUpperCase()} · 28 ДНИ</small><h2>Категории с потенциал за продажби</h2>
 {!!d.errors.length&&<p role="alert">Частични данни · {d.errors.join(' · ')}. Оценката включва само наличните показатели.</p>}
 <div className="pStats">
 <div>Google Organic · GA4<strong>{d.gaSessions??'—'} сесии</strong>{d.gaPurchases??'—'} покупки · {money(d.gaRevenue)}</div>
 <div>Shopify · {label}<strong>{money(d.shopTotal?.net)}</strong>{d.shopTotal?.orders??'—'} поръчки по държава за доставка</div>
 <div>Адреси към категории<strong>{d.linkedCount} / {d.inputCount}</strong>{d.redirected} чрез пренасочване</div>
 </div>
 {d.catalogSize!=null&&<p>Проверени колекции в Shopify · {d.catalogSize}. Свързани категории след обединяване · {d.matched}. {d.redirectSource==='verified'?'Справката за пренасочванията е обновена на 25.12.2026.':''} {d.indexComplete===false?'Пълнотата на каталога не е потвърдена.':''}</p>}
 {!!d.supplementCount&&<p>За {d.supplementCount} категории адресът е потвърден отделно в Shopify на 24.12.2026. Без данни от текущата връзка за продажби и наличности показваме тире.</p>}
 {!!d.otherDestinations&&<p>{d.otherDestinations} стари адреса водят към информационни страници или филтър по марка. Историческите им данни са запазени отделно от продажбите на категориите.</p>}
 {d.kind==='demand'&&<p>Стойността в Shopify е по артикули от всички източници на трафик. Включва и неплатени поръчки. Приходът от органично търсене се вижда отделно в GA4.</p>}
 {d.shared&&<p>Споделен GA4 профил {d.id} · избран по реални сесии за homesector.{market}. Анализът включва само този домейн и www. {d.fallback?'Отделният профил няма Google Organic за периода. Показани са само данните от общия профил.':''}</p>}
 {d.limited&&<p>GA4 отчита ограничения или извадка от данните.</p>}
 {d.gaSessions===0&&<p role="alert">Няма отчетени сесии от Google Organic. Проверете проследяването за този домейн.</p>}
 <div className="seoBar"><input placeholder="Категория или заявка" aria-label="Категория или заявка" value={term} onChange={e=>filter(e.target.value)}/>
 <select aria-label="Избор на категории" value={mode} onChange={e=>show(e.target.value)}>
 <option value="all">Всички категории ({d.rows.length})</option>
 <option value="sales">С поръчки и позиции 4–15 ({d.rows.filter(proven).length})</option>
 <option value="redirect">Със стари адреси ({d.rows.filter(r=>r.aliases.length).length})</option>
 {!!d.otherDestinations&&<option value="other">Към други страници ({d.otherDestinations})</option>}
 <option value="check">За сверяване ({d.rows.length-d.matched-d.otherDestinations})</option></select>
 <select aria-label="Сортиране"  value={sort} onChange={e=>order(e.target.value)}>
 <option value="score">По приоритет</option><option value="net">По стойност в Shopify</option><option value="revenue">По приходи в GA4</option><option value="sessions">По сесии</option><option value="chance">По импресии на позиции 4–15</option></select></div>
 <div className="seoGrid priorityTable"><table><thead><tr>{['Категория','Оценка','Следваща стъпка','Импр. 4–15','Сесии GA4','Покупки GA4','Приход GA4','Поръчки Shopify',label+' · Shopify','На склад¹','Кликове','Импресии','Позиция','Водеща заявка'].map(c=><th key={c}>{c}</th>)}</tr></thead>
 <tbody>{rows.map(r=><tr key={r.handle}><td><a href={'https://homesector.'+market+(r.redirectTo||'/collections/'+encodeURIComponent(r.handle))} target="_blank" rel="noopener noreferrer">{r.title}</a>{r.redirectTo&&<div>{r.redirectTo}</div>}{r.verified&&<div>Сверено отделно</div>}{!!r.aliases.length&&<details><summary>Стари адреси ({r.aliases.length})</summary>{r.aliases.map(h=><div key={h}>{h}</div>)}</details>}</td><td><b>{r.score}</b></td><td>{r.action}</td><td>{r.chance}</td><td>{r.sessions??'—'}</td><td>{r.purchases??'—'}</td><td>{money(r.revenue)}</td><td>{r.orders??'—'}</td><td>{money(r.net)}</td><td>{r.stock}</td><td>{r.clicks}</td><td>{r.impressions}</td><td>{r.position??'—'}</td><td>{r.query||'—'}</td></tr>)}</tbody></table></div>
 {!rows.length&&<p>Няма съвпадения.</p>}
 <p>¹ Продукти с положителна обща наличност сред активните в първите пет бестселъра. Проверете точните варианти преди кампания.</p>
 <details><summary>Как се изчислява приоритетът</summary>
 <p>Обединяваме старите адреси само при пренасочване към конкретна колекция. Кликванията и сесиите се събират. Стойността от Shopify се показва веднъж за съответната категория. Неразпознатите адреси остават за сверяване извън класирането.</p>
 <p>Оценката е относителна за този пазар. Всеки показател се нормализира логаритмично спрямо най-високата стойност. До 45 точки идват от импресии по видими небрандови заявки на позиции 4–15, 15 от сесии, 20 от приход в GA4 и 20 от стойност в Shopify. Отрицателните стойности носят нула точки. Оценката не е прогноза в евро.</p>
 <p>Водещи страници в Search Console и входни страници за google / organic в GA4 {d.id?'(профил '+d.id+')':''}. Редовете включват директните URL на колекции. Общите показатели за домейна включват и продукти, начална страница и статии.</p>
 <p>Shopify обхваща Online Store и Sendway Checkout от всички канали за придобиване. Продуктът се отчита във всяка негова текуща колекция. Не сумирайте категориите и не добавяйте приходите от GA4 към Shopify. Датите следват часовите зони на отделните системи. {d.unmapped?'Непълни продуктови връзки за четирите пазара общо: '+d.unmapped+'.':''}</p>
 {d.kind==='demand'&&<p>При липса на право за отчети използваме текущото количество по приблизителната единична цена след отстъпки. Изключени са анулирани и тестови поръчки. Възможни са неплатени поръчки. Стойността не е счетоводен приход.</p>}
 </details></section>
}
