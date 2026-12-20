let brief, briefLoading
async function getBrief() {
  if (briefLoading) return briefLoading
  briefLoading = (async () => {
    for (const url of ['/api/brief','brief.json']) {
      try {
        const res = await fetch(url,{signal:AbortSignal.timeout(12000)})
        if (!res.ok) continue
        const data = await res.json()
        if (!data.topics?.length) continue
        const preview=await previewCalendar
        if (preview?.coverage?.from===data.day && data.day===calendarDay() && !data.meetings.some(m=>'budget' in m)) {
          data.meetings=data.meetings.filter(m=>!preview.committees[m.unit]).concat(preview.meetings)
            .sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||''))
          data.previewAt=preview.updatedAt
          for (const t of data.topics) t.dates=data.meetings.filter(m=>t.terms.some(term=>m.title.includes(term)))
        }
        data.backup = url==='brief.json'
        data.stale ||= !!res.headers.get('X-Agenda-Stale') || data.backup || Date.now()-Date.parse(data.at)>4*3600000
        brief = data
        showUpdateTime()
        return brief
      } catch {}
    }
    briefLoading = null
  })()
  return briefLoading
}
const shortDay = d => d.slice(5).replace('-','/')
const weekDay = d => '日一二三四五六'[new Date(d).getUTCDay()]
const briefError = '<p>暫時讀不到議題與議程。<a href="#agenda">先去議案看板查原案 →</a></p>'
function sourceTime(b) {
  const ok = b.sources.filter(s=>s.ok).length
  return `<small>${b.stale?'更新未確認，顯示上次整理。':''}焦點整理於 ${localStamp(b.at,true)}${b.day!==b.asOf?' ・ 議案截至 '+esc(b.asOf):''} ・ 新聞來源 ${ok}/${b.sources.length} 家${ok?"":"（無法讀取，這次不計媒體分數）"}${b.calendarOK?'':' ・ 議程讀取失敗'}</small>`
}
function topicReason(t) {
  return [
    t.recent && `近 7 天・${t.recent} 個案號有紀錄`,
    t.dates.length ? `${shortDay(t.dates[0].date)} 有相關會議` : t.first && `${shortDay(t.first.date)} 預排`,
    t.outlets && `${t.outlets} 家媒體提及`,
  ].filter(Boolean).join(' ・ ') || '查看過去的議案'
}
function pick(t,i) {
  return `<a class="pick" href="#topic/${t.id}"><span class="num">0${i+1}</span><span>
    <b>${esc(t.label)}</b>${!i?'<strong>'+esc(t.question)+'</strong>':''}
    <small>${topicReason(t)}</small></span><span aria-hidden="true">↗</span></a>`
}
function briefEntry(a,note='') {
  if (official?.check?.differences.some(x=>x.id===a.id)) note='兩邊紀錄不同，點開核對進度'
  return `<div class="entry">
    <small>${esc(a.date || '日期未列')} ・ ${issueOrg(a)}</small>
    ${issueLink(a.id,a.title)}<span>${esc(note || a.status)}</span></div>`
}
function meeting(m) {
  return `<div class="entry"><small>${shortDay(m.date)} 週${weekDay(m.date)} ${esc(m.time||'')} ・ ${esc(m.unit)}${m.room?' ・ '+esc(m.room):''}</small>${namedSource(m.title,m.url,"會議預報")}</div>`
}
function dayPicker(box,b) {
  const dates = [...new Set(b.meetings.map(m=>m.date))]
  box.innerHTML = `<div class="choices">${dates.map(d=>`<button data-date="${d}">${shortDay(d)}<br>週${weekDay(d)}</button>`).join('')}</div>
    <div id="dayList" aria-live="polite"></div>
    <p class="note">${b.previewAt?'Beta 委員會預報核對於 '+localStamp(b.previewAt,true)+'。':''}${b.calendarOK?'預報可能更動，多日共用議程請查原文。':'暫時讀不到議程。'}${link('查立法院預報','https://www.ly.gov.tw/Pages/MeetingList.aspx?nodeid=135')}</p>`
  function choose(d) {
    $$('[data-date]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.date===d))
    $('#dayList').innerHTML = b.meetings.filter(m=>m.date===d).map(meeting).join('') || '<p>這一週查無預報。</p>'
  }
  $$('[data-date]').forEach(btn=>btn.onclick=()=>choose(btn.dataset.date))
  choose(dates.includes(history.state?.day) ? history.state.day : dates[0])
}
function rememberRecord(a) {
  storage.set('seen-'+a.id, JSON.stringify([a.status,a.date]))
}
async function showChanges() {
  const box = $('#watchChanges')
  const ids = new Set(mySubs.map(s=>s.match(/^議案 (\d{15}) /)?.[1]).filter(Boolean))
  if (!ids.size) {
    box.innerHTML = '點開一個案號，按「關注」。下次來，就能跟上次看的進度比一比。'
    return
  }
  box.textContent = '正在比對關注的案號…'
  await (agendaLoading ||= loadAgenda())
  if (!box.isConnected) return
  if (!agenda) {box.textContent='暫時無法比對，請稍後再試。';return}
  const changed = [],same = []
  for (const a of agenda.rows.filter(a=>ids.has(a.id))) {
    let prev
    try {prev = JSON.parse(storage.get('seen-'+a.id))} catch {}
    if (Array.isArray(prev) && (prev[0]!==a.status || prev[1]!==a.date))
      changed.push(briefEntry(a,`${prev[1]||'日期未列'} ${prev[0]} → ${a.date||'日期未列'} ${a.status}`))
    else same.push(briefEntry(a,prev?'和上次一樣 ・ '+a.status:'點開後開始比對'))
  }
  const missing = ids.size-changed.length-same.length
  box.innerHTML = `<p>截至 ${agenda.asOf}，和這台裝置上次點開時相比，${changed.length} 筆日期或狀態有變。${missing?missing+' 筆查無案號。':''}</p>` + changed.join('') + same.slice(0,3).join('')
  restoreFront(box)
}
function highlights(b) {
  const box = $('#highlights')
  const bill = B.bills.find(a=>a.slug==='116-general')
  const timing = bill && budgetTiming(bill,B.asOf)
  const tabs = [
    () => b.updates.slice(0,4).map(a=>briefEntry(a, a.status+' ・ '+procedure(a.status)[1])).join('') || '近 7 天沒有符合的議案紀錄。',
    () => `${timing?`<a class="entry" href="#board/116-general"><small>人工核對至 ${B.asOf} ・ 法定期限 ${timing.deadline}</small><b>116 年度總預算（公務部分） →</b><span>${timing.label}</span></a>`:''}
      <a class="entry" href="#agenda/late"><b>哪些案子有逾期紀錄？ →</b><small>包含審查已經結束的案號。</small></a>
      <a class="entry" href="#agenda/old"><b>哪些案子至少 90 天沒新紀錄？ →</b><small>滿 90 天就列出。單看天數無法認定有人拖延。</small></a>`,
    () => '<div id="watchChanges"></div><p><a href="#saved">管理所有關注 →</a></p>',
  ]
  function select(i) {
    $$('#switches button').forEach((btn,j)=>btn.setAttribute('aria-pressed',i===j))
    box.innerHTML = tabs[i]()
    if (i===2) showChanges()
  }
  $$('#switches button').forEach((btn,i)=>btn.onclick=()=>select(i))
  select(history.state?.tab || 0)
}
async function showFront() {
  const box = $('#front')
  const [b] = await Promise.all([getBrief(),rosterReady])
  if (!box.isConnected) return
  if (!b) {box.innerHTML=briefError;return}
  const picks = b.topics.filter(t=>t.points.slice(0,4).some(Boolean)).slice(0,5)
  box.innerHTML = `<div class="line"><h2>近期焦點</h2><a href="#topic/rules">為什麼選這幾題？</a></div>
    <div class="picks">${picks.map(pick).join('') || '<p>這週還沒有配對到議題。</p>'}</div>
    <div class="line credit">${sourceTime(b)}<a href="#agenda">看全部 ${b.total.toLocaleString()} 個案號 →</a></div>
    <div class="digest">
      <section><h2>議案追蹤</h2>
      <div id="switches" class="choices"><button>最近進展</button><button>值得追蹤</button><button>我的關注</button></div>
      <div id="highlights" aria-live="polite"></div></section>
      <section><h2>${b.stale?"七天議程（備份）":"未來 7 天議程"}</h2><div id="week"></div></section>
    </div>
    <div class="line"><h2>從生活找議題</h2><a href="#topic/budget">中央總預算 →</a></div>
    <div class="areas">${b.areas.map(([id,name,icon])=>`<a href="#topic/${id}">${stamp(icon)}<span>${name}<small>${b.topics.filter(t=>t.area===id).map(t=>t.label).slice(0,2).join('、')}</small></span></a>`).join('')}</div>`
  highlights(b)
  dayPicker($('#week'),b)
  if ($('#q').value) results()
  restoreFront(main)
}
function scoring(b,t) {
  const factors = ['最近進度','媒體家數','預定議程','案號與分工','讀者推薦']
  return `<h2>焦點怎麼選？</h2>
    <p>從第 11 屆的法律案、中央政府總預算案和條約案，挑出符合編輯關鍵字的議題。近 7 天有紀錄、新聞或近期預排才入選，最多列 5 題。分數反映這裡收錄的動態，不能代表民意或重要性。</p>
    <div class="factors">${[30,25,20,15,10].map((max,i)=>`<div>${factors[i]}<b>${i===1 && !b.sources.some(s=>s.ok)?'暫不計分':(t?t.points[i]+' / ':'')+max+' 分'}</b></div>`).join('')}</div>
    ${t?`<p>本題合計 <b>${t.score} 分</b> ・ 案名與議程找「${esc(t.terms.join('、'))}」，新聞標題找「${esc(t.tags.join('、'))}」。</p>`:''}
    <p>新聞來源 ・ ${b.sources.map(s=>link(s.name,s.url)+(s.ok?'':'（無可用標題）')).join('、') || '暫無資料'}。每家最多計一次，標題相符也可能是不同事件。</p>
    <p>${link('核對計分公式和限制',docs+'#focus')}</p>`
}
function voting(t) {
  const btn = $('#recommend')
  const key = 'recommend-'+t.id
  const today = new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'})
  function done() { btn.disabled=true;btn.textContent='今天已推薦' }
  if (storage.get(key)===today) done()
  btn.onclick = async () => {
    btn.disabled=true
    try {
      const r = await fetch('/api/interest?topic='+t.id,{method:'POST',headers:{'X-Topic-Vote':'1'},credentials:'omit',referrerPolicy:'origin'})
      if (!r.ok || !(await r.json()).ok) throw Error()
      storage.set(key,today)
      done()
    } catch {
      btn.disabled=false
      $('#voteNote').textContent='暫時無法送出推薦，請稍後再試。'
    }
  }
}
async function showTopic(part) {
  const box = $('[data-page="topic"]')
  box.innerHTML='<h1>生活議題</h1><p role="status">正在找相關議案…</p>'
  const [b] = await Promise.all([getBrief(),rosterReady])
  if (location.hash !== '#topic/'+part) return
  const back = '<a href="#home">← 回首頁</a>'
  if (!b) {box.innerHTML=back+briefError;return}
  const area = b.areas.find(a=>a[0]===part)
  const t = b.topics.find(t=>t.id===part)
  const title = t?.label || area?.[1] || '近期焦點'
  document.title=title+'｜國會進行式'
  const head = `<div class="line">${back}${sourceTime(b)}</div><h1>${title}</h1>`
  if (!t) {
    box.innerHTML=head+(area?'':scoring(b)) + b.topics.filter(x=>!area || x.area===part).map(x=>
      `<a class="entry" href="#topic/${x.id}"><b>${esc(x.label)} ・ ${x.total} 個案號 →</b>${esc(x.question)}<small>${topicReason(x)}${!area?' ・ '+x.score+' 分':''}</small></a>`).join('')
    restoreFront(box)
    return
  }
  const parent = b.areas.find(a=>a[0]===t.area)
  box.innerHTML=head+`<div class="ask"><h2>${esc(t.question)}</h2>${topicReason(t)}</div>
    <div class="actions">${parent?`<a href="#topic/${parent[0]}">同類議題 ・ ${parent[1]}</a>`:'<a href="#board/116-general">116 年度總預算進度</a>'}
    <a href="#agenda/topic?id=${t.id}">看全部 ${t.total} 個相關案號 →</a></div>
    <div class="digest">
    <section><h2>立法院有什麼紀錄？</h2><p>每種進度各選最近一案，最多三案。點案名看誰提案、誰審查。不同案號可能是不同版本，也可能是不同的事。</p>
    ${t.picks.map(a=>briefEntry(a,a.status+' ・ '+procedure(a.status)[1])).join('') || '沒有已到日期的紀錄。'}
    ${t.dates.length || t.first?'<h3>同議題的預排</h3><p>會議可能討論其他案子。要確認哪一案排進去了，請點開預報查案名。</p>'+t.dates.map(meeting).join('')+(t.first?briefEntry(t.first,'預排日期，等會後再確認'):''):''}</section>
    <section><h2>新聞怎麼報？</h2><p>近 7 天標題提到相同關鍵字，未必在報導這幾個案子。點標題讀原文。</p>
    <p class="note">只收錄可追溯原始出處的新聞。具有中國官方或中資背景，或高度依賴中國市場或中國補貼的媒體，不予收錄。</p>
    ${t.articles.map(a=>`<div class="entry"><small>${a.date} ・ ${esc(a.name)}</small>${namedSource(a.title,a.url,"新聞原文")}</div>`).join('') || (b.sources.some(s=>s.ok) ? '<p>這次讀到的標題沒有配對到這個議題。</p>' : '<p>新聞來源暫時無法讀取，無法確認有沒有相關報導。</p>')}</section></div>
    ${scoring(b,t)}
    <div class="actions"><button class="primary" id="recommend">推薦這個議題</button><small id="voteNote" role="status">只送出議題代號，與私人關注分開計算。每個瀏覽器每天限一次。</small></div>`
  voting(t)
  restoreFront(box)
}

// 用瀏覽器的歷史項目保存出發位置。從外部直接開案號仍回完整看板。
document.addEventListener('click',e=>{
  const a = e.target.closest('#front a, [data-page="topic"] a, #lookup a')
  if (!a || !a.hash || a.target || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return
  const state = {focus:a.hash,top:scrollY,
    tab:Math.max(0,$$('#switches button').findIndex(b=>b.getAttribute('aria-pressed')==='true')),
    day:$('#week button[aria-pressed="true"]')?.dataset.date}
  history.replaceState(state,'')
})
function restoreFront(box) {
  const state = history.state
  if (!state?.focus) return
  const link = [...box.querySelectorAll('a')].find(a=>a.hash===state.focus)
  if (!link) return
  scrollTo(0,state.top)
  link.focus({preventScroll:true})
  link.scrollIntoView({block:'nearest'})
}
