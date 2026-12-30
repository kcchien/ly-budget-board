let brief, briefLoading
async function getBrief() {
  if (briefLoading) return briefLoading
  briefLoading = (async () => {
    const previewFocus=previewCalendar && fetch('/focus.json',{signal:AbortSignal.timeout(8000)})
      .then(r=>r.ok?r.json():null).catch(()=>null)
    for (const url of ['/api/brief','brief.json']) {
      try {
        const res = await fetch(url,{signal:AbortSignal.timeout(12000)})
        if (!res.ok) continue
        const data = await res.json()
        if (!data.topics?.length) continue
        const [preview,focus]=await Promise.all([previewCalendar,previewFocus])
        if (focus?.events) data.focus={...focus,preview:true}
        // 正式站切換版本時，排程尚未產生事件資料就先讀部署備份。
        if (!previewCalendar && !Array.isArray(data.focus?.events)) continue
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
const briefError = '<p>暫時讀不到議題與議程。<a href="#agenda">先去議案看板查原案</a></p>'
function sourceTime(b) {
  const ok = b.sources.filter(s=>s.ok).length
  return `<small>${b.stale?'更新未確認，顯示上次整理。':''}焦點整理於 ${localStamp(b.at,true)}${b.day!==b.asOf?'，議案截至 '+esc(b.asOf):''}，新聞來源 ${ok}/${b.sources.length} 家${ok?"":"（無法讀取，這次不計媒體分數）"}${b.calendarOK?'':'，議程讀取失敗'}</small>`
}
function topicReason(t,b=brief) {
  const {from,to}=meetingWeek()
  const coverage=meetingCoverage(b)
  const dates=b.calendarOK===true && coverage.overlap?t.dates.filter(m=>m.date>=coverage.from && m.date<=coverage.to):[]
  const first=t.first?.date>=from && t.first.date<=to ? t.first : null
  return [
    t.recent && `近 7 天：${t.recent} 個案號有紀錄`,
    dates.length ? `${shortDay(dates[0].date)} 有相關會議` : first && `${shortDay(first.date)} 預排`,
    t.outlets && `${t.outlets} 家媒體提及`,
  ].filter(Boolean).join('。') || '查看過去的議案'
}
function pick(t,i) {
  return `<a class="pick" href="#topic/${t.id}"><span class="num">0${i+1}</span><span>
    <b>${esc(t.label)}</b>${!i?'<strong>'+esc(t.question)+'</strong>':''}
    <small>${esc(eventReason(t))}</small></span></a>`
}
function briefEntry(a,note='') {
  if (official?.check?.differences.some(x=>x.id===a.id)) note='兩邊紀錄不同，點開核對進度'
  return `<div class="entry">
    <small class="metadata"><span>${esc(a.date || '日期未列')}</span><span>${issueOrg(a)}</span></small>
    ${issueLink(a.id,a.title)}<span>${esc(note || a.status)}</span></div>`
}
function dayPicker(box,b) {
  const today=calendarDay()
  const coverage=meetingCoverage(b,today)
  const dates=Array.from({length:7},(_,i)=>new Date(Date.parse(today+'T00:00:00Z')+i*86400000).toISOString().slice(0,10))
  box.innerHTML = `<p class="note">目前七天：${coverage.week.from} 至 ${coverage.week.to}。${coverage.data?`本批資料範圍：${coverage.data.from} 至 ${coverage.data.to}。`:'本批資料範圍未確認。'}</p>
    <div class="choices">${dates.map(d=>`<button data-date="${d}">${meetingDayLabel(d)} ${shortDay(d)}<br>週${weekDay(d)}<br>${meetingDateState(b,d,coverage)}</button>`).join('')}</div>
    <p id="dayStatus" class="note" role="status"></p>
    <div id="dayList"></div>
    ${meetingNotes(b)}<p class="note">${link('查立法院預報',meetingForecast)}</p>`
  function choose(d) {
    if (today!==calendarDay()) {
      dayPicker(box,b)
      const next=box.querySelector(`[data-date="${d}"]`) || box.querySelector('[data-date]')
      next.click()
      next.focus()
      return
    }
    box.querySelectorAll('[data-date]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.date===d)))
    const state=meetingDateState(b,d,coverage)
    const listed=state==='未涵蓋'?[]:b.meetings.filter(m=>m.date===d)
    // 只播報筆數。整份清單若設成即時播報，每點開一場都會重念全文。
    $('#dayStatus').textContent = listed.length?`列出 ${listed.length} 場，點開看完整議程。`:''
    $('#dayList').innerHTML = state==='未涵蓋'?'<p>本批資料未涵蓋這一天，無法確認有沒有場次。請查官方預報。</p>':
      (state==='來源失敗'?'<p>議程讀取失敗，無法確認當日安排。請查官方預報。</p>':'')+
      removedNote(b.removed,b.meetings,null,d)+
      (meetingRows(listed,b) || (state==='未列場次'?'<p>本批資料涵蓋這一天，但未列出當日預報，不代表沒有開會。</p>':''))
  }
  box.querySelectorAll('[data-date]').forEach(btn=>btn.onclick=()=>choose(btn.dataset.date))
  choose(dates.includes(history.state?.day) ? history.state.day : today)
}
function rememberRecord(a) {
  storage.set('seen-'+a.id, JSON.stringify([a.status,a.date]))
}
async function showChanges() {
  const box = $('#watchChanges')
  const focused = box.contains(document.activeElement) && document.activeElement.hash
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
      changed.push(briefEntry(a,`上次：${prev[1]||'日期未列'} ${prev[0]}；這次：${a.date||'日期未列'} ${a.status}`))
    else same.push(briefEntry(a,prev?'和上次一樣，'+a.status:'點開後開始比對'))
  }
  const missing = ids.size-changed.length-same.length
  box.innerHTML = `<p>截至 ${agenda.asOf}，和這台裝置上次點開時相比，${changed.length} 筆日期或狀態有變。${missing?missing+' 筆查無案號。':''}</p>` + changed.join('') + same.slice(0,3).join('')
  // 重畫會換掉連結，焦點原本在清單裡就放回同一案。
  if (focused) [...box.querySelectorAll('a')].find(a=>a.hash===focused)?.focus({preventScroll:true})
}
function highlights(b) {
  const box = $('#highlights')
  const bill = B.bills.find(a=>a.slug==='116-general')
  const timing = bill && budgetTiming(bill,B.asOf)
  const tabs = [
    () => b.updates.slice(0,4).map(a=>briefEntry(a, a.status+'，'+procedure(a.status)[1])).join('') || '近 7 天沒有符合的議案紀錄。',
    () => `${timing?`<a class="entry" href="#board/116-general"><small>人工核對至 ${B.asOf}，法定期限 ${timing.deadline}</small><b>116 年度總預算（公務部分）</b><span>${timing.label}</span></a>`:''}
      <a class="entry" href="#agenda/late"><b>哪些案子有逾期紀錄？</b><small>包含審查已經結束的案號。</small></a>
      <a class="entry" href="#agenda/old"><b>哪些案子至少 90 天沒新紀錄？</b><small>滿 90 天就列出。單看天數無法認定有人拖延。</small></a>`,
    () => '<div id="watchChanges"></div><p><a href="#saved">管理所有關注</a></p>',
  ]
  function select(i) {
    $$('#switches button').forEach((btn,j)=>btn.setAttribute('aria-pressed',i===j))
    box.innerHTML = tabs[i]()
    if (i!==2) return
    // 只在切到這裡時回到出發位置。之後清單重畫，不移動讀者正在看的地方。
    const list = $('#watchChanges')
    showChanges().then(()=>restoreFront(list))
  }
  $$('#switches button').forEach((btn,i)=>btn.onclick=()=>select(i))
  select(history.state?.tab || 0)
}
async function showFront() {
  const box = $('#front')
  const [b] = await Promise.all([getBrief(),rosterReady])
  if (!box.isConnected) return
  if (!b) {box.innerHTML=briefError;return}
  const picks = b.focus?.events.slice(0,5) || []
  box.innerHTML = `<div class="line"><h2>近期焦點</h2><a href="#topic/rules">為什麼選這幾題？</a></div>
    <div class="picks">${picks.map(pick).join('') || '<p>暫無近期焦點。</p>'}</div>
    <div class="line credit">${focusTime(b.focus)}<a href="#agenda">看全部 ${b.total.toLocaleString()} 個案號</a></div>
    <div class="digest">
      <section><h2>議案追蹤</h2>
      <div id="switches" class="choices"><button>最近進展</button><button>值得追蹤</button><button>我的關注</button></div>
      <div id="highlights" aria-live="polite"></div></section>
      <section><h2>${b.stale?"七天議程（備份）":"未來 7 天議程"}</h2><div id="week"></div></section>
    </div>
    <div class="line"><h2>從生活找議題</h2><a href="#topic/budget">中央總預算</a></div>
    <a class="entry" href="#topic/drone"><b>無人機預算，誰在審？</b><small>116 年度：人工核對 1 筆採購，查看科目與官方原件</small></a>
    <div class="areas">${b.areas.map(([id,name,icon])=>`<a href="#topic/${id}">${stamp(icon)}<span>${name}<small>${b.topics.filter(t=>t.area===id).map(t=>t.label).slice(0,2).join('、')}</small></span></a>`).join('')}</div>`
  highlights(b)
  dayPicker($('#week'),b)
  if ($('#q').value) results()
  restoreFront(main)
}
function focusTime(f) {
  if (!f) return '<small>這次沒有取得事件資料，仍可查完整看板。</small>'
  const ok=f.sources.filter(s=>s.ok).length
  const stale=Date.now()-Date.parse(f.at)>4*3600000
  return `<small class="metadata">${f.preview?'<span>預覽快照</span>':''}${stale?'<span>沿用舊資料</span>':''}<span>議案擷取於 ${localStamp(f.at,true)}</span><span>讀到 ${ok}/${f.sources.length} 家新聞${ok?'':'，本次不計新聞分'}</span></small>`
}
function eventReason(e) {
  const kind=e.decision?'院會決議':e.future?'預排議程':'議案紀錄'
  const stage=e.future?'還要等會後確認':({
    '通過先予動支':'同意先用這筆錢，領取日另看公告',
    '提案修正通過':'改過提案內容後通過',
    '審查完畢':'審完了，還要查最後結果',
    '逕付二讀(交付協商)':'先交各黨團討論',
  })[e.stage] || e.stage
  const count=e.ids.length>1 ? e.ids.length+' 案中有 '+e.atStage+' 案' : ''
  const action=e.stage==='審查完畢' && count ? '審查完畢' : stage
  return [shortDay(e.date)+' '+kind+'：'+count+action,e.outlets && e.outlets+' 家媒體提及'].filter(Boolean).join('。')
}
function focusScoring(f,e) {
  if (!f) return briefError
  const factors=['日期','審議進度','生活用語','新聞報導','讀者推薦']
  const formula=docs.replace('/main/',f.preview?'/beta/':'/main/')+'#focus'
  return `<h2>焦點怎麼選？</h2>
    <p>從近 7 天的紀錄和接下來 6 天的預排找題目。這次有 ${f.rows.toLocaleString()} 個案號，整理成 ${f.count.toLocaleString()} 組。首頁取前 5 組，多提幾案不會加分。同分先比審議進度分，再比日期分，仍同分就按最小案號由小到大排。排名不代表民意。</p>
    <div class="factors">${[20,30,15,25,10].map((max,i)=>`<div>${factors[i]}<b>${e?e.points[i]+' / ':''}${max} 分</b></div>`).join('')}</div>
    ${e?`<p>合計 <b>${e.score} 分</b>。依「${esc(e.stage)}」計分。${e.life?'題名有「'+esc(e.life)+'」，符合生活用語。':'題名沒有配到生活用語。'}新聞近兩天 ${e.lastTwo} 篇，前五天 ${e.articles.length-e.lastTwo} 篇。</p>`:''}
    <p>同一部法律的不同版本放在一起。機關照預算決議交來的書面報告，同一年度合成一題，審議進度固定給 5 分。其他案子比對類別和完整案名。部分院會決議另由編輯核對公報、改寫題名。用詞和來源都會影響排名。</p>
    <p>新聞來源，${f.sources.map(s=>link(s.name,s.url)+(s.ok?'':'（這次沒讀到標題）')).join('、') || '暫無資料'}。只比對七天內讀到的標題，這次沒讀到的來源沿用先前讀到的。讀到來源不代表有報導這一題。</p>
    <p>${link('核對計分公式和限制',formula)}</p>`
}
function eventPage(e,f) {
  const a=e.entries[0]
  const plain = e.future ? '這是預定日期，不能據此判斷當天是否通過。'
    : e.stage.includes('審查完畢') ? '「審查完畢」只表示審查告一段落。要知道哪些內容真的通過，還要核對院會紀錄。'
    : e.stage.includes('協商') ? '各黨團要坐下來談。談出結論後還要看院會怎麼決定。'
    : '這裡顯示議案登記的進度。日期可能只是排進會議的日子。'
  return `<div class="ask"><h2>${esc(e.question)}</h2>${esc(eventReason(e))}</div>
    <p>${e.atStage<e.ids.length?'同組案號的進度不同。':''}${esc(e.answer || plain)}${!e.decision && !e.future && e.stage!=='審查完畢'?' 議案欄位寫的是「'+esc(e.stage)+'」。':''}</p>
    <p><b>接下來看什麼？</b> ${esc(e.next || (e.future?'等會後查議事錄和表決結果。':procedure(a.status)[1]))}</p>
    <div class="actions">
      ${e.decision?link('立法院 '+e.decision.date+' 院會紀錄（公報初稿）',e.decision.url):''}
      ${e.report?link('中央社報導',e.report):''}
      ${e.budget?`<a href="#board/${e.budget}">對照 116 年度總預算</a>`:''}
      <a href="#agenda/topic?id=${e.id}">看全部 ${e.ids.length} 個相關案號</a>
    </div>
    <div class="digest">
    <section><h2>立法院怎麼記？</h2>
      <p>${e.decision?'案號頁可能列出同一次院會的其他日期。確認結果請看上面的院會紀錄，不能把後面的日期當成另一次表決。':e.ids.length>1?'同組案號分別計算進度，最多列三案。預排的日期要等會後再確認。':'點開案名看提案人、進度與原文。'}</p>
      ${e.entries.map(r=>e.decision
        ? `<div class="entry"><small>${issueOrg(r)}，議程所列日期 ${esc(r.date)}</small>${issueLink(r.id,'「'+e.label+'」議案詳情')}</div>`
        : briefEntry(r,r.date>f.asOf?'預排，仍待會後確認':r.status)).join('')}</section>
    <section><h2>哪些新聞提到這件事？</h2>
      <p>${e.tags.length?'比對標題中的「'+esc(e.tags.join('、'))+'」。同一個詞可能指不同事件。':'案名太長或太短，沒有適合比對的新聞關鍵字。'}手動附上的報導不另加分。</p>
      ${e.articles.map(a=>`<div class="entry"><small>${esc(a.date)}，${esc(a.name)}</small>${namedSource(a.title,a.url,'新聞原文')}</div>`).join('') || (f.sources.some(s=>s.ok)?'這批標題沒有配對到相關報導。':'新聞來源暫時無法讀取。')}</section></div>
    ${focusScoring(f,e)}
    ${f.preview?'<p class="note">Beta 只在部署時試算，不計入推薦。</p>':'<div class="actions"><button class="primary" id="recommend">推薦事件</button><small id="voteNote" role="status">只送出事件代號，每個瀏覽器每天限一次。</small></div>'}`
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
function droneTopic() {
  return `<article class="drone-budget">
    <div class="actions"><a href="#home"><svg class=action-icon viewBox=0,0,24,24 aria-hidden=true focusable=false><path d=M18,12H6l6,-6M6,12l6,6 /></svg> 回首頁</a><a href="#topic/defense">國防與外交議題</a></div>
    <h1>無人機預算，誰在審？</h1>
    <p>116 年度中央政府總預算案：公務單位預算（公開部分）。人工核對於 <time datetime="2026-12-21">2026 年 12 月 21 日</time>，不隨議案資料自動更新。</p>
    <div class="ask"><h2>這個議題在預算裡</h2>已核對資通電軍的 1 筆訓練型無人機採購，由外交及國防委員會審查。本項初審、協商與三讀結果待查。</div>
    <p>這是試辦案例，不是全國無人機預算總額。人工逐頁比對當年度預算書與審查分配表，可能漏列其他機關、科目及未公開內容；未以關鍵字命中或委員會職掌推定。</p>
    <h2>哪個機關、哪個科目？</h2>
    <p><b>主管機關：國防部。</b>預算書機關：國防部資通電軍指揮部；分支計畫承辦單位：作情處。</p>
    <ol>
      <li>工作計畫 <b>120100 教育訓練業務</b>：71,775 千元。</li>
      <li>分支計畫 <b>120116 訓練綜合作業</b>：31,036 千元。</li>
      <li>一級用途別 <b>2000 業務費</b>：29,136 千元。</li>
      <li>用途別 <b>2048 軍事裝備及設施</b>：15,858 千元。</li>
    </ol>
    <p>「訓練型無人機採購」是上述用途別的說明項目，並非獨立科目。原件另在「四、其他」明列該採購案計需 15,858 千元，納入 116 年度執行。上層金額包含其他工作，不能相加。</p>
    <h2>各階段的金額</h2>
    <p>以下只列這筆採購案，單位為新臺幣千元；原編 15,858 千元等於 1,585.8 萬元。</p>
    <div class="factors"><div>原編<b>15,858 千元</b></div><div>初審<b>待查</b></div><div>協商<b>待查</b></div><div>三讀<b>待查</b></div></div>
    <p>待查表示尚未取得並核對本項結果，不代表零元、未審查或照原編通過。</p>
    <h2>誰在審、查到哪一步？</h2>
    <p>116 年度審查分配表把「國防部、國防部所屬（含國家安全局）」列在外交及國防委員會。當年度分案頁明載「交外交及國防委員會」，並列委員會審查紀錄。11 月 4 日議程明列國防部主管收支預算，但僅有詢答，不能當成本項已審畢。</p>
    <p><b>本項可確認的階段：已交付委員會審查；後續個別決議待查。</b>分案涵蓋其他機關，最新會議日期不能直接套到本項；委員會卡片的整體進度也不代表這筆採購的結果。下一步須核對相同機關與科目的審查報告、協商及院會決議。</p>
    <div class="actions"><button data-committee="foreign-defense" aria-haspopup="dialog">外交及國防委員會卡片</button><a href="#board/116-general">116 年度總預算</a></div>
    <h2>逐頁核對官方原件</h2>
    <p>PDF 頁次與紙上頁碼不同，請先確認頁首年度、機關與科目。若瀏覽器沒有跳到指定頁，手動輸入 PDF 頁次。</p>
    <div class="actions">
      ${link('國防部預算書：PDF 第 530 頁（印刷 494 頁），分支計畫', 'https://www.mnd.gov.tw/File/59015#page=530')}
      ${link('國防部預算書：PDF 第 531 頁（印刷 495 頁），採購與金額', 'https://www.mnd.gov.tw/File/59015#page=531')}
      ${link('立法院審查分配表：PDF 第 3 頁（報 3）', 'https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/06/04/LCEWA01_110604_00255.pdf#page=3')}
      ${link('立法院當年度分案與進度（網頁）', 'https://ppg.ly.gov.tw/ppg/bills/301110233820200/details')}
      ${link('立法院 11 月 4 日國防部審查議程（網頁）', 'https://ppg.ly.gov.tw/ppg/sittings/2026103039/details?meetingDate=115%2F11%2F04')}
      ${link('國防部預算書下載入口', 'https://www.mnd.gov.tw/Publication/71877')}
      ${link('立法院審查分配表下載入口', 'https://ppg.ly.gov.tw/ppg/bills/301110242330000/details')}
    </div>
  </article>`
}
async function showTopic(part) {
  const box = $('[data-page="topic"]')
  // 人工查核案例不依賴即時焦點服務，來源失效時仍可查原件。
  if (part==='drone') {
    document.title='無人機預算，誰在審？｜國會進行式'
    box.innerHTML=droneTopic()
    restoreFront(box)
    return
  }
  box.innerHTML='<h1>生活議題</h1><p role="status">正在找相關議案…</p>'
  const [b] = await Promise.all([getBrief(),rosterReady])
  if (location.hash !== '#topic/'+part) return
  const back = '<a href="#home"><svg class=action-icon viewBox=0,0,24,24 aria-hidden=true focusable=false><path d=M18,12H6l6,-6M6,12l6,6 /></svg> 回首頁</a>'
  if (!b) {box.innerHTML=back+briefError;return}
  const area = b.areas.find(a=>a[0]===part)
  const t = b.topics.find(t=>t.id===part)
  const event = b.focus?.events.find(e=>e.id===part)
  const title = event?.label || t?.label || area?.[1] || '近期焦點'
  document.title=title+'｜國會進行式'
  const head = `<div class="line">${back}${area||t?sourceTime(b):focusTime(b.focus)}</div><h1>${esc(title)}</h1>`
  if (event) {
    box.innerHTML=head+topicMeetings(b,[event.label,...event.tags])+eventPage(event,b.focus)
    if (!b.focus.preview) voting(event)
    restoreFront(box)
    return
  }
  if (!area && !t) {
    const old=part.match(/^event-(\d{15})$/)
    box.innerHTML=head+(old?`<p>這題已不在本次清單。<a href="#agenda/${old[1]}">查原案</a></p>`:'')+focusScoring(b.focus)+
      (b.focus?`<h2>本次前 ${b.focus.events.length} 題</h2>`+b.focus.events.map(x=>
        `<a class="entry" href="#topic/${x.id}"><b>${esc(x.label)}，${x.score} 分</b><small>${esc(eventReason(x))}</small></a>`).join(''):'')
    restoreFront(box)
    return
  }
  if (!t) {
    box.innerHTML=head+(part==='defense'?'<a class="entry" href="#topic/drone"><b>無人機預算，誰在審？</b><small>116 年度：人工核對 1 筆採購與審查分工</small></a>':'')+b.topics.filter(x=>x.area===part).map(x=>
      `<a class="entry" href="#topic/${x.id}"><b>${esc(x.label)}，${x.total} 個案號</b>${esc(x.question)}<small>${topicReason(x,b)}</small></a>`).join('')
    restoreFront(box)
    return
  }
  const parent = b.areas.find(a=>a[0]===t.area)
  const {from,to}=meetingWeek()
  const first=t.first?.date>=from && t.first.date<=to ? t.first : null
  box.innerHTML=head+`<div class="ask"><h2>${esc(t.question)}</h2>${topicReason(t,b)}</div>${topicMeetings(b,t.terms)}
    <div class="actions">${parent?`<a href="#topic/${parent[0]}">同類議題，${parent[1]}</a>`:'<a href="#board/116-general">116 年度總預算進度</a>'}
    <a href="#agenda/topic?id=${t.id}">看全部 ${t.total} 個相關案號</a></div>
    <div class="digest">
    <section><h2>立法院有什麼紀錄？</h2><p>每種進度各選最近一案，最多三案。點案名看誰提案、誰審查。不同案號可能是不同版本，也可能是不同的事。</p>
    ${t.picks.map(a=>briefEntry(a,a.status+'，'+procedure(a.status)[1])).join('') || '沒有已到日期的紀錄。'}
    ${first?'<h3>同議題的預排</h3><p>會議可能討論其他案子。要確認哪一案排進去了，請點開預報查案名。</p>'+briefEntry(first,'預排日期，等會後再確認'):''}</section>
    <section><h2>新聞怎麼報？</h2><p>近 7 天標題提到相同關鍵字，未必在報導這幾個案子。點標題讀原文。</p>
    <p class="note">只收錄可追溯原始出處的新聞。具有中國官方或中資背景，或高度依賴中國市場或中國補貼的媒體，不予收錄。</p>
    ${t.articles.map(a=>`<div class="entry"><small>${a.date}，${esc(a.name)}</small>${namedSource(a.title,a.url,"新聞原文")}</div>`).join('') || (b.sources.some(s=>s.ok) ? '<p>這次讀到的標題沒有配對到這個議題。</p>' : '<p>新聞來源暫時無法讀取，無法確認有沒有相關報導。</p>')}</section></div>
    <p>這是生活分類，與首頁的<a href="#topic/rules">近期事件排名</a>分開。</p>`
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
