const labels = {
  queued:"Чака", reading:"Проверка", sending:"Набиране", active:"В разговор", unknown:"За сверяване",
  confirmed:"Потвърдена", review:"За преглед", no_answer:"Без отговор", failed:"Грешка",
  skipped:"Пропусната", closed:"Приключена", dead:"Грешка в Shopify", opt_out:"Без обаждания",
  wrong_number:"Грешен номер", duplicate_review:"Две поръчки", callback_requested:"Иска обаждане",
  change_requested:"Иска промяна", cancellation_requested:"Иска отказ", unavailable_stock:"Проверка на наличност",
  human_review:"Нужен е служител", unknown_eta:"Непотвърден срок", paid:"Платена", cod:"Наложен платеж",
  voicemail:"Гласова поща", uncertain:"Неясен отговор", cancelled:"Анулирана", fulfilled:"Изпратена",
  draft:"За преглед", reviewed:"Прегледана", dismissed:"Отхвърлена", shipping_update:"Известие за изпращане", order_confirmation:"Потвърждение на поръчка", delivery_coordination:"Уточняване на доставка", availability_update:"Информация за наличност", callback:"Обратно обаждане",
  duplicate:"Двойна поръчка", timeout:"Изтекло време", done:"Завършен", delivered:"Доставена",
  refused:"Отказана", returned:"Върната", blocked:"Блокиран"
};
const scenarios=["confirmed","paid","duplicate","change_requested","cancellation_requested","callback_requested","unavailable_stock","unknown_eta","wrong_number","no_answer","voicemail","uncertain","cancelled","fulfilled","opt_out","failed","timeout","human_review"];
const escapeHTML = v => String(v ?? "—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const label = k => escapeHTML(Object.hasOwn(labels,k)?labels[k]:k || "—");
const time = v => new Date(v*1000).toLocaleString("bg-BG",{timeZone:"Europe/Sofia",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
const ratio = (x,y) => y?Math.round(100*x/y)+"%":"—";
const opts = (list,k) => list.map(x=>`<option value="${escapeHTML(x)}" ${x===k?"selected":""}>${label(x)}</option>`).join("");
const price = j => j.total ? new Intl.NumberFormat("bg-BG",{style:"currency",currency:j.currency}).format(Number(j.total)):"—";
const pill = j => `<span class="tag ${j.state}">${label(j.state)}</span>`;

class Phone extends HTMLElement {
  tab="list"; query=""; filter=""; market=""; selected="";
  connectedCallback(){
    this.innerHTML="<p>Зареждане на разговорите…</p>";
    this.onclick=e=>{const b=e.target.closest("button"); if(b)this.act(b).catch(()=>this.error("Действието не завърши. Опреснете данните."))};
    this.oninput=e=>{
      if(["query","filter","market"].includes(e.target.id)){
        this[e.target.id]=e.target.value;
        this.rows();
      }
    };
    this.onsubmit=e=>{e.preventDefault();this.save(e.target)};
    this.call();
  }
  disconnectedCallback(){this.stopVoice?.()}
  error(msg){
    const target=this.querySelector("[role=alert]");
    if(target) target.textContent=msg;
    else this.innerHTML=`<p>${escapeHTML(msg)}</p><button data-a="reload">Опитай отново</button>`;
  }
  async call(cmd,value,id=this.selected){
    try{
      const r=await fetch("/api/phone",cmd?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({cmd,value,id,confirm:true,version:this.data.version})}:{cache:"no-store"});
      const d=await r.json();
      if(!r.ok)throw Error(d.error||"Проверете достъпа и опитайте отново.");
      if(cmd==="voice")return d;
      this.data=d;
      if(cmd==="simulate"){this.selected=d.selected;this.tab="list";this.filter=this.query=this.market=""}
      this.render();
      if(cmd==="task_review")this.querySelector("[role=status]").textContent="Прегледът е записан. Не е извършено обаждане.";
      if(cmd==="settings")this.querySelector("[role=status]").textContent="Настройките са запазени.";
    }catch(e){this.error(e.message)}
  }
  async act(b){
    const {a,v}=b.dataset;
    if(a!=="voice")this.stopVoice?.();
    if(a==="tab"){this.selected="";this.tab=v;this.render()}
    if(a==="reload")await this.call();
    if(a==="open"){this.selected=v;this.render();this.querySelector(".details")?.scrollIntoView({block:"nearest"})}
    if(a==="stop")await this.call("stop");
    if(a==="task_review"){
      if(!confirm((b.dataset.decision==="reviewed"?"Отбележи прегледана":"Отхвърли")+"? Не се извършва обаждане."))return;
      b.disabled=true;
      await this.call(a,b.dataset.decision,v);
      if(b.isConnected)b.disabled=false;
    }
    if(a==="simulate"){b.disabled=true;await this.call(a,this.querySelector("#scenario").value);b.disabled=false}
    if(a==="voice"){
      if(this.stopVoice){this.stopVoice();return}
      if(!confirm("Синтетичен разговор с ElevenLabs през микрофона. Използва кредити. Продължавате ли?"))return;
      const data=await this.call("voice");
      if(data&&b.isConnected)await this.startVoice(data,b);
    }
    if(["close","clear","verdict","cost","delivery","reconcile","suppress"].includes(a)){
      const val=this.querySelector("#"+a)?.value||"";
      if(confirm(b.textContent+"? Действието е само в Hub."))await this.call(a,val,a==="reconcile"?v:this.selected)
    }
  }
  render(){
    const d=this.data,s=d.settings, sim=d.mode==="simulation";
    if(this.tab==="tasks"&&!d.taskReviewReady)this.tab="list";
    this.innerHTML=`<div class="top"><div><h1>AI телефонен асистент</h1>
      <div class="sub">${sim?"Симулация · Само тестови данни":s.dry?"Проверка без набиране":"Ограничен пилот"} · ${s.stop||!s.enabled?"Набирането е изключено":"Опашката е включена"}</div></div>
      <div class="line"><button data-a="reload">Опресни</button>${d.role!=="viewer"?'<button class="stop" data-a="stop">■ Спри набиранията</button>':""}</div></div>
      <div class="tabs">${[["list","Разговори"],...(d.taskReviewReady?[["tasks","Задачи от ChatGPT"]]:[]),["test","Тестов разговор"],["settings","Настройки"]].map(([k,t])=>`<button data-a="tab" data-v="${k}" aria-pressed="${this.tab===k}">${t}</button>`).join("")}</div>
      <div role="alert"></div><div role="status"></div>`;
    this.insertAdjacentHTML("beforeend",this.tab==="list"?this.list():this.tab==="test"?this.test():this.tab==="tasks"?this.tasks():this.settings());
    if(this.tab==="list")this.rows();
  }
  list(){
    const d=this.data, today=d.jobs.filter(j=>j.today), n=(...states)=>today.filter(j=>states.includes(j.state)).length;
    const checks=today.filter(j=>j.verdict), deliveries=today.filter(j=>j.delivery);
    const confirmed=n("confirmed"), times=today.filter(j=>j.state==="confirmed"&&j.history[0]).map(j=>j.history[0].finished-j.created);
    const metrics=[["Поръчки днес",today.length],["Чакащи",n("queued","reading","active","sending")],["Потвърдени",confirmed],["За преглед",n("review","unknown")],["Без отговор",n("no_answer")],["Грешки",n("dead","unknown")+today.filter(j=>j.reason==="failed").length]];
    return `<div class="tiles">${metrics.map(([k,v])=>`<div><small>${k}</small><strong>${v}</strong></div>`).join("")}</div>
    <div class="summary"><span>Разговори <b>${(d.seconds/60).toFixed(1)} мин</b></span><span>Отчетен разход <b>${d.mode==="simulation"?"Без таксуване":d.actual==null?"Непълен":"$"+d.actual.toFixed(2)}</b></span>
    <span>Спестено време ≈ <b>${d.settings.manual_seconds?Math.round(confirmed*d.settings.manual_seconds/60)+" мин":"—"}</b></span></div>
    <details><summary>Показатели за днес · София</summary><p>Свързани по продължителност ${ratio(d.connected,d.calls)} · Средно до потвърждение ${times.length?Math.round(times.reduce((s,n)=>s+n,0)/times.length)+" сек":"—"} · Точност спрямо проверка ${ratio(checks.filter(j=>j.verdict===j.history[0]?.result).length,checks.length)} · Отказани или върнати ${ratio(deliveries.filter(j=>j.delivery!=="delivered").length,deliveries.length)} · Разход за потвърждение ${d.actual!=null&&confirmed&&d.mode==="pilot"?"$"+(d.actual/confirmed).toFixed(3):"—"}</p></details>
    ${this.detail()}<div class="panel"><div class="tools"><h2>Поръчки</h2><input aria-label="Търсене" id="query" placeholder="Номер или артикул" value="${escapeHTML(this.query)}"><select id="filter" aria-label="Статус"><option value="">Всички статуси</option>${opts([...new Set(d.jobs.map(j=>j.state))],this.filter)}</select><select id="market" aria-label="Пазар"><option value="">Всички пазари</option>${opts(["BG","GR","RO","HU"],this.market)}</select></div>
    <div class="scroll"><table><thead><tr>${["Поръчка","Пазар","Сума","Плащане","Бр.","Статус","Опити","Резюме"].map(t=>"<th>"+t+"</th>").join("")}</tr></thead><tbody></tbody></table></div></div>`;
  }
  rows(){
    const rows=this.data.jobs.filter(j=>(!this.filter||j.state===this.filter)&&(!this.market||j.market===this.market)&&[j.name,j.id,j.items?.flat().join(" ")].join(" ").toLowerCase().includes(this.query.toLowerCase()));
    this.querySelector("tbody").innerHTML=rows.map(j=>`<tr><td><button class="link" data-a="open" data-v="${j.id}">${escapeHTML(j.name)}</button><small>${time(j.created)}</small></td><td>${j.market}</td><td>${escapeHTML(price(j))}</td><td>${label(j.payment)}</td><td>${j.items?.reduce((s,i)=>s+i[2],0)??"—"}</td><td>${pill(j)}</td><td>${j.tries}</td><td>${label(j.history[0]?.action||j.reason)}</td></tr>`).join("")||'<tr><td colspan="8">Няма съвпадения.</td></tr>';
  }
  detail(){
    const d=this.data,j=d.jobs.find(x=>x.id===this.selected);
    if(!j)return "";
    const a=j.history[0], ids=a?.orders||[j.id], staff=d.role!=="viewer",admin=d.role==="admin";
    return `<section class="panel details"><div class="top"><h2>${ids.length>1?"Сравнение на поръчки":"Детайли"} · ${escapeHTML(j.mask)}</h2><button data-a="open" data-v="">Затвори</button></div>
    <div class="compare">${ids.map(id=>d.jobs.find(x=>x.id===id)).filter(Boolean).map(x=>`<div><b>${escapeHTML(x.name)} · ${escapeHTML(price(x))}</b> ${pill(x)}<p>${(x.items||[]).map(i=>escapeHTML(i[1])+" × "+i[2]).join(" · ")}</p>${label(x.payment)} · ${escapeHTML(x.shipping)} ${d.shop?`<a href="https://${d.shop}/admin/orders/${x.id}" target="_blank" rel="noopener noreferrer">Shopify ↗</a>`:""}</div>`).join("")}</div>
    <p><b>${label(j.reason||j.state)}</b> · ${j.state==="review"?"За Моника или служител":j.state==="queued"?"Следваща проверка "+time(j.due):"Без автоматична промяна в Shopify"}</p>
    ${j.history.map(h=>`<p>${time(h.started)} · ${label(h.result||h.state)} · ${h.seconds??"—"} сек · Увереност ${h.confidence==null?"—":Math.round(h.confidence*100)+"%"} · ${label(h.reason)} ${escapeHTML(h.action!==h.reason?h.action||"": "")}</p>`).join("")}
    ${staff?`<div class="line">${["review","dead","queued","no_answer"].includes(j.state)?'<button data-a="close">Приключи ръчно</button>':""}
    ${a?`<select id="verdict" aria-label="Проверен резултат">${opts(scenarios.filter(x=>!["duplicate","uncertain","timeout","voicemail","paid","cancelled","fulfilled","unknown_eta"].includes(x)).concat("duplicate_review"),j.verdict)}</select><button data-a="verdict">Оцени резултата</button>`:""}
    <button data-a="suppress">Не звъни повече на този номер</button><select id="delivery" aria-label="Резултат от доставка">${opts(["delivered","returned","refused"],j.delivery)}</select><button data-a="delivery">Запиши доставка</button></div>
    ${d.mode==="pilot"&&j.state==="review"&&["unknown_eta","unavailable_stock"].includes(j.reason)?'<div class="line"><input type="date" id="clear" aria-label="Дата"><button data-a="clear">Потвърди резервирана наличност и дата за следващия час</button></div>':""}
    ${admin&&d.mode==="pilot"&&a?`<div class="line"><input id="cost" placeholder="Фактура, USD" value="${a.actual_micros==null?"":a.actual_micros/1e6}"><button data-a="cost">Запиши разход</button><input id="reconcile" placeholder="Conversation ID" value="${escapeHTML(a.conversation||"")}"><button data-a="reconcile" data-v="${a.id}">Свери с ElevenLabs</button></div>`:""}`:""}</section>`;
  }

  tasks(){
    const d=this.data.taskDrafts;
    if(!d)return '<section class="panel"><h2>Задачи от ChatGPT</h2><p>Данните са временно недостъпни. Опреснете.</p></section>';
    return `<section class="panel tasks"><div class="top"><div><h2>Задачи от ChatGPT</h2>
      <p class="sub">Само фиктивни поръчки · Прегледът не разрешава набиране.</p></div><b>${d.pending} за преглед / ${d.total} общо</b></div>
      ${d.total>d.items.length?'<p>Показани са до 100 задачи, с приоритет на чакащите.</p>':""}
      <div class="task-list">${d.items.map(t=>`<article class="task-card"><div><b>${escapeHTML(t.order_ref)}</b><p>${label(t.purpose)} · ${time(t.created_at)}</p><small>Изтича: ${time(t.expires_at)}</small></div>
        <span class="tag ${t.status==="draft"?"review":t.status==="reviewed"?"confirmed":""}">${label(t.status)}</span>
        ${t.status==="draft"?`<div class="line"><button class="primary" data-a="task_review" data-v="${escapeHTML(t.id)}" data-decision="reviewed">Отбележи прегледана</button><button data-a="task_review" data-v="${escapeHTML(t.id)}" data-decision="dismissed">Отхвърли</button></div>`:`<small>Решение: ${time(t.reviewed_at)} · Без обаждане</small>`}</article>`).join("")||'<p>Няма задачи. Създайте тестова чернова през MCP.</p>'}</div></section>`;
  }
  test(){
    return `<section class="panel test"><h2>Пробна поръчка</h2>
      <p>Панел Колва · 1 бр. · 79,00 € · Офис на Еконт</p>
      ${this.data.mode==="simulation"&&this.data.role!=="viewer"?`<div class="line"><select id="scenario" aria-label="Сценарий">${opts(scenarios)}</select><button class="primary" data-a="simulate">Симулирай разговор</button></div><p>Сценарият прескача изчакването и работи в отделна опашка без телефония.</p>`:"Симулациите са достъпни само в тестова среда."}
      <hr><h2>Микрофон · ElevenLabs</h2>
      ${this.data.voiceReady?'<p>Поръчка T1024 · две вази Лина · 39,90 € · платена</p><button data-a="voice">Включи микрофона</button><p id="voiceInfo"></p>':'<p>Нужни са частна тестова среда и конфигуриран гласов агент. Микрофонът е изключен.</p>'}
      </section>`;
  }
  settings(){
    const d=this.data,s=d.settings,sim=d.mode==="simulation";
    const field=(k,title)=>`<label>${title}<input name="${k}" type="${typeof s[k]==="number"?"number":"text"}" value="${escapeHTML(s[k])}"></label>`;
    return `<form class="panel"><fieldset ${d.role==="admin"?"":"disabled"}><h2>Управление на опашката</h2>
    <div class="line">${[["enabled","Активна"],["stop","Аварийно спиране"],["dry","Без набиране"]].map(([k,t])=>`<label><input type="checkbox" name="${k}" ${s[k]?"checked":""} ${k==="dry"&&sim?"disabled":""}>${t}</label>`).join("")}</div>
    <div class="line">${["BG · Български · EUR","GR · Ελληνικά · EUR","RO · Română · RON","HU · Magyar · HUF"].map(t=>`<label><input name="markets" type="checkbox" value="${t.slice(0,2)}" ${s.markets.includes(t.slice(0,2))?"checked":""} ${!t.startsWith("BG")?"disabled":""}>${t}</label>`).join("")}</div>
    <div class="fields">${Object.entries({start:"Начален час",end:"Краен час",delay:"Изчакване, мин",attempts:"Опити, 1–2",interval:"Между опити, мин",minutes:"Минути на ден",dollars:"Дневен лимит, USD",manual_seconds:"Ръчна обработка, сек"}).map(([k,t])=>field(k,t)).join("")}</div>
    <h2>Телефония</h2><div class="fields"><label>Оператор<select name="provider">${opts(["twilio","sip-trunk"],s.provider)}</select></label>${field("agent","Агент ID")}${field("voice","Глас ID")}${field("number","Номер ID")}</div>
    ${sim?"<p>Тестовата среда не приема телефонни номера и не набира.</p>":`<label>Одобрени номера, разделени със запетая<input name="allow" value="${escapeHTML(s.allow.join(","))}"></label>`}
    ${d.role==="admin"?'<button class="primary">Запази настройките</button>':""}</fieldset></form>`;
  }
  save(form){
    if(!confirm("Запазване на настройките за тази среда?"))return;
    const fd=new FormData(form),s={...this.data.settings};
    for(const k of Object.keys(s)){
      if(k==="markets")s[k]=fd.getAll(k);
      else if(k==="allow")s[k]=String(fd.get(k)||"").split(",").map(x=>x.trim()).filter(Boolean);
      else if(typeof s[k]==="number")s[k]=Number(fd.get(k));
      else if(typeof s[k]==="boolean")s[k]=fd.has(k);
      else s[k]=fd.get(k);
    }
    if(this.data.mode==="simulation")s.dry=true;
    this.call("settings",s);
  }
  async startVoice(data,b){
    const info=this.querySelector("#voiceInfo");
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
    if(!b.isConnected){stream.getTracks().forEach(t=>t.stop());return}
    let ws,ctx,timer,next=0,ready=false;
    const playing=new Set();
    const interrupt=()=>{playing.forEach(s=>s.stop());playing.clear();next=0};
    this.stopVoice=()=>{
      this.stopVoice=null; clearTimeout(timer);stream.getTracks().forEach(t=>t.stop());
      interrupt();ws?.close();ctx?.close();b.textContent="Включи микрофона";info.textContent="Сесията приключи.";
    };
    try{
      ctx=new AudioContext({sampleRate:16000});
      await ctx.resume();
      ws=new WebSocket(data.url);
      b.textContent="Спри разговора";
      timer=setTimeout(()=>this.stopVoice?.(),180000);
      const input=ctx.createMediaStreamSource(stream), processor=ctx.createScriptProcessor(2048,1,1);
      input.connect(processor);processor.connect(ctx.destination);
      processor.onaudioprocess=e=>{
        if(!ready||ws.readyState!==1)return;
        const pcm=Int16Array.from(e.inputBuffer.getChannelData(0),v=>Math.min(1,Math.max(-1,v))*32767);
        ws.send(JSON.stringify({user_audio_chunk:btoa(String.fromCharCode(...new Uint8Array(pcm.buffer)))}));
      };
      ws.onopen=()=>ws.send(JSON.stringify({type:"conversation_initiation_client_data",dynamic_variables:data.variables}));
      ws.onmessage=e=>{
        const m=JSON.parse(e.data),meta=m.conversation_initiation_metadata_event;
        if(meta){
          if([meta.agent_output_audio_format,meta.user_input_audio_format].some(x=>x!=="pcm_16000")){
            this.stopVoice?.();this.error("Изберете PCM 16 kHz.");return;
          }
          ready=true;info.textContent="Микрофонът е включен.";
        }
        if(m.type==="ping")ws.send(JSON.stringify({type:"pong",event_id:m.ping_event.event_id}));
        if(m.type==="interruption")interrupt();
        if(m.type==="audio"&&ready){
          const samples=new Int16Array(Uint8Array.from(atob(m.audio_event.audio_base_64),c=>c.charCodeAt(0)).buffer);
          const buf=ctx.createBuffer(1,samples.length,16000);
          buf.copyToChannel(Float32Array.from(samples,v=>v/32768),0);
          const src=ctx.createBufferSource();src.buffer=buf;src.connect(ctx.destination);
          playing.add(src);src.onended=()=>playing.delete(src);
          next=Math.max(next,ctx.currentTime);src.start(next);next+=buf.duration;
        }
      };
      ws.onerror=()=>this.error("Гласовата връзка прекъсна.");
      ws.onclose=()=>{if(this.stopVoice&&b.isConnected)this.stopVoice()};
    }catch(e){this.stopVoice?.();throw e}
  }
}
if(!customElements.get("hs-phone"))customElements.define("hs-phone",Phone);
