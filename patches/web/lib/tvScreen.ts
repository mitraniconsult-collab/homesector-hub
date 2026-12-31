export function screen(kiosk:boolean){
const html=String.raw`<!doctype html><html lang="bg"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Homesector TV · Ямбол</title>
<style>
*{box-sizing:border-box}body{background:#f5f4f0;color:#282522;margin:0;font:14px Arial,sans-serif}
button,select,input{font:inherit;color:inherit;background:white;border:1px solid #dedbd4;border-radius:8px;padding:10px;cursor:pointer;min-width:0}button:hover{border-color:#763b33}button:disabled{opacity:.42;cursor:default}
.primary,.on{background:#49232a;color:white;border-color:#49232a}header,.line,.tools,.item{display:flex;align-items:center;gap:10px}header,.line{justify-content:space-between}
header{background:#fff;padding:18px 4vw;border-bottom:1px solid #ddd9d2;flex-wrap:wrap}
header b{font-size:19px;letter-spacing:-.7px}header b span{background:#49232a;color:white;font-size:12px;padding:4px;border-radius:4px;vertical-align:middle}
main{max-width:1380px;margin:auto;padding:26px 4vw;display:grid;grid-template-columns:1fr minmax(330px,37%);gap:30px}
h1,h2,p{margin:0}h1{font:38px Georgia,serif;letter-spacing:-1px}h2{font-size:17px}p,label{color:#70685e;line-height:1.55}small{font-size:12px}a{color:inherit}
.box{padding:18px;border:1px solid #e6e2db;border-radius:14px;background:white;margin:16px 0}
#notice{background:#eee8dd;padding:12px 16px;border-radius:10px;margin-top:14px;font-size:13px;line-height:1.5}
#mode{display:flex;gap:5px;margin:12px 0}#mode button{flex:1}
.fields{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
label{font-size:12px}label input,label select{display:block;width:100%;margin:4px 0 8px;font-size:14px;color:#332822}
#strict{accent-color:#49232a;width:auto;display:inline;margin:0 6px 0 0}
.tools{flex-wrap:wrap}#search{flex:1;cursor:text}#list{max-height:530px;overflow:auto}#queue{max-height:275px;overflow:auto}
.item{border-top:1px solid #efede8;padding:10px 0;font-size:13px;line-height:1.35}.item img{width:53px;height:53px;object-fit:cover;border-radius:7px}.item div{flex:1;min-width:0;overflow-wrap:anywhere}.item button{padding:7px}.item small{color:#766b62;display:block;margin-top:3px}.item.active{background:#fbf5eb}
aside{position:sticky;top:15px;align-self:start;text-align:center}aside>.tools{justify-content:center;margin:10px 0}
#frame{width:min(100%,43dvh);margin:auto;box-shadow:0 12px 35px #39230c24}
#tv{width:100%;aspect-ratio:9/16;position:relative;container-type:inline-size;overflow:hidden;background:#faf5eb;color:#40232b;text-align:left;--tone:#51242b;--fg:#fff8ee}
#tv.ink{background:#222522;color:#fff9ed;--tone:#e3c9a7;--fg:#222522}
figure{height:102cqw;margin:0;overflow:hidden;background:#f1ece2}
#hero{width:100%;height:100%;object-fit:cover;display:block;animation:drift var(--duration) linear forwards}
@keyframes drift{to{transform:scale(1.045)}}
#mast{position:absolute;top:0;left:0;right:0;color:white;background:linear-gradient(#130b067a,transparent);padding:5.4cqw 6cqw 13cqw;font-size:4.7cqw;letter-spacing:.42cqw;font-weight:bold}
#mast span{font-size:2.55cqw;letter-spacing:.55cqw;font-weight:400}
#off{position:absolute;top:90cqw;left:0;background:var(--tone);color:var(--fg);font-size:6.4cqw;line-height:12cqw;padding:0 6cqw;font-weight:600;letter-spacing:-.32cqw}
#copy{padding:5cqw 6cqw 0;height:39cqw}
#brand{font-size:2.75cqw;text-transform:uppercase;letter-spacing:.5cqw;font-weight:bold}
#name{font:8.6cqw/1.04 Georgia,'Times New Roman',serif;letter-spacing:-.28cqw;margin:1.6cqw 0 2cqw;white-space:nowrap}
#price{font-size:12.1cqw;font-weight:bold;letter-spacing:-.65cqw;line-height:1.04}
s{font-size:4.9cqw;margin-left:4cqw;opacity:.63;letter-spacing:-.2cqw}
#foot{border-top:1px solid #96796366;margin:0 6cqw;height:36.7cqw;gap:0}
#foot strong{font-size:5.6cqw;line-height:1.05;letter-spacing:-.18cqw}
#foot em{display:block;font:3.2cqw Arial;margin-top:2.7cqw;letter-spacing:.13cqw}
#qr{width:31cqw;display:block}#fallback{position:absolute;inset:0;background:#49232a;color:#fff7e6;text-align:center;padding-top:78cqw;font:6cqw Georgia}
#exit{display:none}.stage{background:#111;height:100dvh;display:grid;place-items:center}.stage header,.stage section,.stage aside>*:not(#frame){display:none}.stage main,.stage aside{display:contents}.stage #frame{width:min(100vw,56.25dvh);margin:0}.stage #exit{display:block;position:fixed;right:10px;top:10px;opacity:0}.stage #exit:hover,.stage #exit:focus{opacity:1}
@media(max-width:850px){main{grid-template-columns:100%;padding:14px;gap:10px}aside{position:static;grid-row:1}#frame{width:min(65vw,34dvh)}.fields{grid-template-columns:repeat(2,1fr)}.box{padding:12px}.item{gap:5px}.item img{width:38px;height:44px}.item button{padding:5px}h1{font-size:31px}}
#tv.cinema{background:#24221d;color:#fffaf0}
#tv.cinema figure{height:100%;position:absolute;inset:0}
#tv.cinema figure:after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.33),transparent 25%,transparent 42%,rgba(19,15,12,.18) 49%,rgba(19,15,12,.91) 83%,#171510 100%)}
#tv.cinema #mast{background:none;font-size:4.15cqw;letter-spacing:.55cqw}
#tv.cinema #copy{position:absolute;bottom:32cqw;width:100%;height:auto;padding:0 6cqw}
#tv.cinema #brand{font-size:3.1cqw;font-weight:400;letter-spacing:.55cqw}
#tv.cinema #name{margin:2cqw 0 3cqw;font-weight:400}
#tv.cinema #price{font-size:10cqw;letter-spacing:-.52cqw}
#tv.cinema #off{display:none}
#tv.cinema #foot{position:absolute;bottom:0;width:88cqw;height:28cqw;border-color:#fff6}
#tv.cinema #foot strong{font-size:4.3cqw;font-weight:400}
#tv.cinema #foot br{display:none}
#tv.cinema #foot em{margin-top:1.6cqw;font-size:3cqw;opacity:.8}
#tv.cinema #qr{width:24cqw}
#movie{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}
#tv.productFilm #movie{object-fit:contain;top:0;height:100cqw;background:#fafafa}
#tv.productFilm figure:after{background:linear-gradient(180deg,#14100f88,transparent 16%,transparent 56%,#2e2924 56.3%,#171510)}
#tv.productFilm #copy{bottom:30cqw}
#tv.mood #copy,#tv.mood #foot{visibility:hidden}
#tv.mood #story{display:block;position:absolute;left:6cqw;bottom:11cqw;right:5cqw;font:italic 10cqw/1 Georgia,serif;letter-spacing:-.3cqw}
#story{display:none}
#tv.mood #story:before{content:'ВЕЧЕР У ДОМА';font:3cqw Arial;letter-spacing:.65cqw;display:block;margin-bottom:4cqw}
#tv #fallback{z-index:5}
#tv.closed{background:black}#tv.closed>*{display:none!important}.stage:has(.closed){background:black}
#tv.cinema #foot em{font-size:2.7cqw}
</style>
<body><header><b>HOMESECTOR <span>TV</span></b><div class="tools"><a id="live" href="/tv/yambol" target="_blank" rel="noopener">Отвори ТВ</a><a id="hub" href="/">Към Hub</a><button id="open">Цял екран</button><button id="save" class="primary" disabled>Запази</button></div></header>
<main><section><div class="line"><h1>Витрина Ямбол</h1><span id="state" role="status">Зареждане…</span></div>
<div id="notice"></div>
<div class="box"><label><input id="schedule" type="checkbox" style="display:inline;width:auto"> Автоматична програма · София</label><p id="phase"></p>
<p>08:00 Сутрин · 10:00 Ден · 18:00 Вечер · 21:00 Късна витрина · 23:30 Черен екран</p><a href="/yambol" target="_blank" rel="noopener">Страница за клиенти ↗</a></div><p id="libraryInfo"></p>
<div class="box"><div class="line"><h2>Подбор на продукти</h2><select id="skin"><option value="cinema">Кино</option><option value="paper">Слонова кост</option><option value="ink">Графит</option></select></div>
<div id="mode"><button>Автоматично</button><button>Смесено</button><button>Ръчно</button></div>
<p id="hint"></p><br>
<div class="fields"><label>Мин. отстъпка %<input type="number" id="min" min="0" max="95"></label><label>До брой оферти<input type="number" id="limit" min="1" max="30"></label><label>Секунди<input type="number" id="sec" min="8" max="60"></label><label>Марка<select id="brandFilter"></select></label></div>
<div class="tools"><label><input id="strict" type="checkbox">Само от склада · без бройки в Ямбол</label><label>Мин. бройки в склада<input id="stock" type="number" min="1" max="99" style="width:65px;display:inline;margin-left:6px"></label></div></div>
<div class="box"><div class="line"><h2>Ръчен избор</h2><span id="pins"></span></div><div id="queue"></div></div>
<div class="box"><div class="line"><h2>Продукти и видеа</h2><button id="more">Следваща група →</button></div><br>
<div class="tools"><input type="search" id="search" placeholder="Име, марка, SKU или линк от homesector.bg"><button id="lookup">Намери</button></div>
<p id="count"></p><div id="list"></div></div></section>
<aside><div id="frame"><div id="tv">
<figure><video id="movie" muted playsinline hidden referrerpolicy="no-referrer"></video><img id="hero" referrerpolicy="no-referrer" alt=""></figure>
<div id="mast" class="line">HOMESECTOR<span>ЯМБОЛ</span></div><div id="off"></div>
<div id="story"></div><div id="copy"><div id="brand"></div><div id="name"></div><span id="price"></span><s id="old"></s></div>
<div id="foot" class="line"><div><strong>Сканирай и <br>поръчай онлайн</strong><em>homesector.bg/yambol</em></div><a id="link" target="_blank" rel="noopener"><img id="qr" alt="Виж офертата"></a></div>
<div id="fallback">HOMESECTOR<br>homesector.bg</div></div></div>
<div class="tools"><button id="prev">←</button><button id="pause">Пауза</button><button id="next">→</button><span id="position"></span></div><p id="caption"></p></aside></main>
<button id="exit">Назад</button>
<script>
const demo=null, kiosk=${kiosk}, $=id=>document.getElementById(id)
const modes=['auto','mix','manual'], money=n=>(n/100).toFixed(2).replace('.',',')+' €'
const storage='homesector-tv-v3', defaults={mode:'mix',min:5,limit:12,stock:2,strict:false,skin:'cinema',brand:'',page:1,sec:13,pins:[],hide:[]}
const db=new Map()
let code='',sentAt=0,phase='',lastList=''
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Sofia',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
function program(now=new Date()){
 if(!c.schedule)return 'Свободен режим'
 const t=clock.format(now)
 return t<'08:00'||t>='23:30'?'Почивка':t<'10:00'?'Сутрин':t<'18:00'?'Ден':t<'21:00'?'Вечер':'Късна витрина'
}
function transmit(){
 if(!kiosk||!ready||!playing.length||Date.now()-loaded>300000)return
 const rotated=playing.slice(index).concat(playing.slice(0,index))
 const cards=rotated.map(x=>({id:x.id,handle:x.handle,title:x.title,price:x.price,photo:x.publicPhoto}))
 const key=JSON.stringify(playing.map(x=>[x.id,x.price]))
 if(key===lastList&&Date.now()-sentAt<60000)return
 sentAt=Date.now();lastList=key
 fetch('/api/tv/window',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cards,sec:c.sec}),signal:AbortSignal.timeout(9000)}).then(r=>{if(!r.ok)sentAt=0}).catch(()=>{sentAt=0})
}
let c=structuredClone(defaults),checked=false,playing=[],index=0,timer,paused=false,ready=false,errors=0,loaded=0
const discount=x=>x.old>x.price?100*(x.old-x.price)/x.old:0
function eligible(x){
 return x&&x.price>0&&(x.old>x.price||x.clip||x.libraryImage)&&!c.hide.includes(x.id)&&(!c.strict||(checked&&x.qty>=c.stock&&x.local===0))
}
function select(){
 const pinned=c.mode==='auto'?[]:c.pins.map(p=>db.get(p.id)).filter(eligible)
 const seen=new Set(pinned.map(p=>p.id))
 const automatic=c.mode==='manual'?[]:[...db.values()].filter(x=>eligible(x)&&!seen.has(x.id)&&discount(x)>=c.min&&(!c.brand||x.brand===c.brand)).sort((a,b)=>discount(b)-discount(a))
 return pinned.concat(automatic).slice(0,c.limit)
}
function fit(){
 let el=$('name'),size=c.skin==='cinema'?9.5:8.6
 el.style.fontSize=size+'cqw'
 while(el.scrollWidth>el.clientWidth+1&&size>3){size-=.2;el.style.fontSize=size+'cqw'}
}
function show(i){
 clearTimeout(timer)
 const movie=$('movie')
 movie.onplaying=movie.onerror=movie.onended=null
 movie.pause();movie.hidden=true;movie.removeAttribute('src');movie.load()
 $('tv').className=c.skin
 if(kiosk&&program()==='Почивка'){$('tv').className='closed';return}
 const n=playing.length
 index=n?(i+n)%n:0
 $('position').textContent=n?(index+1)+' / '+n:'0 / 0'
 $('caption').textContent=n?'Цикъл · '+n*c.sec+' сек.':'Няма подходящи оферти'
 $('fallback').hidden=false
 if(!n){$('hero').onload=null;$('link').removeAttribute('href');return}
 transmit()
 const x=playing[index]
 $('tv').className=c.skin
 $('tv').style.setProperty('--duration',c.sec+'s')
 const img=$('hero')
 img.onload=()=>{if(playing[index]===x)$('fallback').hidden=true}
 img.onerror=()=>{$('fallback').hidden=false}
 img.style.animation='none';void img.offsetWidth;img.style.animation=''
 img.src=x.photo
 $('brand').textContent=x.brand
 const short={'45916940435723':'Детско кресло Club','45916941091083':'Легло Монтесори Bosco','52794949239051':'Шезлонг Mallorca','52152253874443':'Шкаф за баня Sicela','52097643643147':'Помощна маса Alix','53311246532875':'Стенно огледало Homy','53474774974731':'Възглавница Mosai','53462021079307':'Четири чаши Ayla','53318559760651':'Две табли Elya','52101878382859':'Възглавница Cactus','52812907577611':'Купа за салата Arha','46618512097547':'Кутия за бижута Lana','45180476457227':'Органайзер за кафе','46106848297227':'Нощна лампа Panther'}
 const label=x.title.split(',')[0].replace(new RegExp(x.brand.replace(/[.*+?^{}$()|[\]\\]/g,'\\$&'),'i'),'').replace(/\s+/g,' ').trim()
 $('name').textContent=short[x.id]||(label.length>43?label.slice(0,40)+'…':label)+(x.title.includes(' · ')?' · '+x.title.split(' · ').pop():'')
 fit()
 $('price').textContent=money(x.price);$('old').textContent=money(x.old)
 $('off').textContent='−'+Math.floor(discount(x)+1e-7)+'%'
 $('link').href='https://homesector.bg/yambol';$('qr').src=code
 $('old').hidden=$('off').hidden=!(x.old>x.price)
 $('foot').querySelector('strong').textContent=phase==='Ден'?'Виж цялата селекция':phase==='Сутрин'?'Идеи за дома':'Сканирай и поръчай'
 if(c.skin==='cinema'&&x.clip&&!paused){
 const end=()=>{movie.hidden=true;movie.pause();$('tv').classList.remove('mood','productFilm')}
 $('foot').querySelector('strong').textContent=phase==='Ден'?'Виж цялата селекция':phase==='Сутрин'?'Идеи за дома':'Сканирай и поръчай'
 $('story').textContent=['Време заедно','Малките детайли','Топли нюанси'][index%3]
 movie.muted=true;movie.src=x.clip
 movie.onplaying=()=>{
 if(playing[index]!==x||movie.currentTime>=c.sec-5)return
 movie.hidden=false;$('tv').classList.add(x.mood?'mood':'productFilm')
 }
 movie.onended=movie.onerror=end
 movie.ontimeupdate=()=>{if(movie.currentTime>=Math.min(phase==='Късна витрина'||phase==='Сутрин'?10:phase==='Ден'?4:6,c.sec-5))end()}
 movie.play().catch(()=>{if(playing[index]===x)end()})
 }
 if(!paused)timer=setTimeout(()=>show(index+1),c.sec*1000)
}
function button(parent,label,fn,title){
 const b=document.createElement('button');b.textContent=label;b.title=title||label;b.onclick=fn;parent.append(b);return b
}
function row(parent,x,id,i){
 const item=document.createElement('div');item.className='item'
 const img=document.createElement('img');if(x){img.src=x.photo;img.loading='lazy';item.append(img)}
 const info=document.createElement('div'),detail=document.createElement('small')
 info.textContent=x?x.title:'Недостъпен вариант '+id
 detail.textContent=x?(x.clip?'Видео · ':'')+money(x.price)+' · '+(x.sku||x.id)+(x.qty!==null?' · склад '+x.qty:'')+(x.local!==null?' · Ямбол '+x.local:''):'Пропуска се в ротацията'
 info.append(detail);item.append(info)
 const on=playing.findIndex(p=>p.id===id)
 if(on>=0){item.classList.add('active');button(item,'№'+(on+1),()=>show(on),'Покажи в прегледа')}
 if(i!==undefined){
 const swap=j=>{[c.pins[i],c.pins[j]]=[c.pins[j],c.pins[i]];change()}
 button(item,'↑',()=>swap(i-1),'Нагоре').disabled=!i
 button(item,'↓',()=>swap(i+1),'Надолу').disabled=i===c.pins.length-1
 button(item,'×',()=>{c.pins.splice(i,1);change()},'Премахни от ръчния избор')
 }else{
 const pinned=c.pins.some(p=>p.id===id),hidden=c.hide.includes(id)
 button(item,pinned?'✓':'+ Добави',()=>{
 if(c.pins.length>=30)return
 c.hide=c.hide.filter(a=>a!==id);c.pins.push({id,handle:x.handle})
 if(c.mode==='auto')c.mode='mix'
 c.limit=Math.max(c.limit,c.pins.length);change();const k=playing.findIndex(p=>p.id===id);if(k>=0)show(k)
 }).disabled=pinned||c.pins.length>=30
 button(item,hidden?'Върни':'Скрий',()=>{if(hidden)c.hide=c.hide.filter(a=>a!==id);else{c.hide.push(id);c.pins=c.pins.filter(a=>a.id!==id)}change()}).disabled=!hidden&&c.hide.length>=300
 }
 parent.append(item)
}
function list(){
 const q=$('search').value.toLowerCase().trim(),box=$('list')
 box.replaceChildren()
 const rows=[...db.values()].filter(x=>[x.title,x.sku,x.id,x.brand,x.handle].join(' ').toLowerCase().includes(q))
 $('count').textContent=rows.length+' варианта · '+c.hide.length+' скрити'+(demo?'':' · група '+((c.page-1)/5+1))
 rows.forEach(x=>row(box,x,x.id))
}
function paint(startAt=0){
 phase=program()
 playing=select()
 if(kiosk){
 sentAt=0
 const rank=x=>phase==='Сутрин'||phase==='Късна витрина'?(x.mood?3:x.clip?2:1):phase==='Вечер'?discount(x):0
 if(c.mode!=='manual'&&c.schedule){
 const first=c.mode==='mix'?playing.filter(x=>c.pins.some(p=>p.id===x.id)).length:0
 playing=playing.slice(0,first).concat(playing.slice(first).sort((a,b)=>rank(b)-rank(a)))
 }
 }
 $('phase').textContent='Сега · '+phase
 $('schedule').checked=!!c.schedule
 if(!kiosk){
 $('notice').textContent=(demo?'Демо · 31.12.2026 · Настройките се пазят само в този браузър. ':'')+(checked?'Свързани наличности по обекти. ':'Липсва проверка по обекти. ')+(c.strict?(checked?'Артикули без потвърдени количества се пропускат.':'Строгият филтър спира всички оферти.'):'Показват се онлайн оферти, включително възможни наличности в магазина.')+(errors?' Неуспешни заявки: '+errors:'')
 $('libraryInfo').textContent=(demo?'Архив на Homesector':'Медийна библиотека')+' · '+[...db.values()].filter(x=>x.clip).length+' видеа · '+[...db.values()].filter(x=>x.libraryImage).length+' снимки. Видеата се показват в режим „Кино“.'
 const brands=[...new Set([...db.values()].map(x=>x.brand).concat(c.brand))].filter(Boolean).sort()
 $('brandFilter').replaceChildren(new Option('Всички',''),...brands.map(x=>new Option(x,x)))
 $('brandFilter').value=c.brand
 for(const k of ['min','sec','limit','stock','skin'])$(k).value=c[k]
 $('strict').checked=c.strict
 $('stock').disabled=!c.strict
 $('min').disabled=$('brandFilter').disabled=c.mode==='manual'
 Array.from($('mode').children).forEach((el,i)=>el.className=c.mode===modes[i]?'on':'')
 $('hint').textContent={mix:'Първо ръчният избор, после автоматични оферти до лимита.',manual:'Само избраните от теб оферти, в зададения ред.',auto:'Промоциите се подреждат по отстъпка. Ръчният списък се пази.'}[c.mode]
 $('queue').replaceChildren();$('pins').textContent=c.pins.length+' / 30'
 c.pins.forEach((p,i)=>row($('queue'),db.get(p.id),p.id,i))
 if(!c.pins.length)$('queue').textContent='Избери „+ Добави“ от промоциите долу.'
 list()
 }
 show(Math.max(0,startAt))
}
$('schedule').onchange=e=>{c.schedule=e.target.checked;change()}
function change(){$('state').textContent='Незапазени промени';paint()}
Array.from($('mode').children).forEach((el,i)=>el.onclick=()=>{c.mode=modes[i];change()})
for(const k of ['min','limit','sec','stock'])$(k).onchange=e=>{const el=e.target;c[k]=Math.max(+el.min,Math.min(+el.max,Math.round(+el.value)));change()}
$('brandFilter').onchange=e=>{c.brand=e.target.value;change()}
$('skin').onchange=e=>{c.skin=e.target.value;change()}
$('strict').onchange=e=>{c.strict=e.target.checked;change()}
$('search').oninput=list
$('prev').onclick=()=>show(index-1);$('next').onclick=()=>show(index+1)
$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'Пусни':'Пауза';show(index)}
function stage(v){document.body.classList.toggle('stage',v);fit()}
$('open').onclick=()=>{stage(true);document.documentElement.requestFullscreen?.().catch(()=>{})}
$('exit').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();stage(false)}
document.onfullscreenchange=()=>{if(!document.fullscreenElement&&!kiosk)stage(false)}
window.onresize=fit
document.onkeydown=e=>{
 if(kiosk)return
 if(e.target.matches('input,select'))return
 if(e.key==='Escape'&&!kiosk)stage(false)
 if(e.key==='ArrowRight')show(index+1)
 if(e.key==='ArrowLeft')show(index-1)
 if(e.code==='Space'){e.preventDefault();$('pause').click()}
}
async function request(q=''){
 const res=await fetch('/api/tv'+q,{cache:'no-store',signal:AbortSignal.timeout(55000)})
 if(!res.ok)throw Error()
 return res.json()
}
function ingest(d){code=d.code;for(const x of d.rows)db.set(x.id,x);errors=d.failed;checked=d.checked}
$('lookup').onclick=async()=>{
 if(demo)return list()
 try{
 if(!$('search').value.startsWith('https://'))return list()
 const u=new URL($('search').value)
 if(u.hostname!=='homesector.bg'||!u.pathname.startsWith('/products/'))throw Error()
 const handle=decodeURIComponent(u.pathname.split('/')[2])
 const d=await request('?handle='+encodeURIComponent(handle))
 if(!d.rows.length){$('state').textContent='Няма подходящ продукт';return}
 ingest(d);$('search').value=handle;paint()
 }catch{$('state').textContent='Въведи адрес на продукт от homesector.bg'}
}
$('more').onclick=async()=>{
 const p=c.page>=56?1:c.page+5
 $('more').disabled=true
 try{
 const d=await request('?page='+p)
 if(d.failed)throw Error()
 for(const id of db.keys())if(!c.pins.some(a=>a.id===id))db.delete(id)
 c.page=p;ingest(d);$('search').value='';change()
 }catch{$('state').textContent='Грешка при зареждане'}
 $('more').disabled=false
}
$('save').onclick=async()=>{
 if(!ready)return
 const body=JSON.stringify(c)
 $('save').disabled=true
 try{
 if(demo)localStorage.setItem(storage,body)
 else if(!(await fetch('/api/tv',{method:'POST',headers:{'Content-Type':'application/json'},body})).ok)throw Error()
 $('state').textContent=body!==JSON.stringify(c)?'Незапазени промени':demo?'Запазено локално':'Запазено в Hub'
 }catch{$('state').textContent='Неуспешен запис'}
 $('save').disabled=false
}
async function start(){
 if(kiosk){stage(true);$('exit').remove();$('pause').disabled=true}
 try{
 if(demo){
 $('lookup').hidden=true;$('search').placeholder='Име, марка или SKU';$('live').hidden=$('hub').hidden=$('more').hidden=true
 demo.forEach(x=>db.set(x.id,x))
 c.pins=demo.slice(0,7).map(({id,handle})=>({id,handle}))
 try{c=JSON.parse(localStorage.getItem(storage))||c}catch{}
 }else{
 const d=await request();ingest(d);c=d.cfg||c
 if(kiosk&&!d.cfg)db.clear()
 }
 ready=true;loaded=Date.now();$('save').disabled=false
 $('state').textContent=demo?'Демонстрация':'Заредено'
 paint()
 }catch{$('state').textContent='Неуспешно зареждане';$('notice').textContent='Провери връзката с Hub и презареди.'}
 setInterval(()=>{
 if(!ready||phase===program())return
 if(kiosk&&Date.now()-loaded>=300000)return
 if(kiosk)paint()
 else {$('phase').textContent='Сега · '+program();phase=program()}
 },2000)
 if(kiosk){
 setInterval(()=>{if(!loaded||Date.now()-loaded>300000){playing=[];show(0)}},5000)
 let pending=false
 setInterval(async()=>{
 if(pending||Date.now()-loaded<230000)return
 pending=true
 try{
 const d=await request()
 const nextId=playing[(index+1)%playing.length]?.id
 db.clear()
 if(d.cfg){c=d.cfg;ingest(d)}
 loaded=Date.now()
 paint(select().findIndex(x=>x.id===nextId))
 }catch{if(Date.now()-loaded>=300000){playing=[];show(0)}}
 finally{pending=false}
 },15000)
 }
}
start()

</script></body></html>`
return new Response(html,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","X-Robots-Tag":"noindex"}})
}