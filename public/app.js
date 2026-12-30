const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)]
const B = window.BOARD
let MEMBERS = {}
const ICONS = {
  talk: '<path d="M2 4h14v10H9l-5 4v-4H2zM8 18h8l4 3v-3h2V8h-3M6 8h6"/>',
  vote: '<path d="M5 10V3h14v7M9 6l2 2 4-4M5 11l-3 4v6h20v-6l-3-4M2 15h20M8 12h8"/>',
  notice: '<path d="M3 10h6l11-6v16L9 14H3zM9 10v4M5 15l2 6h4l-2-6"/>',
  rain: '<path d="M6 14a4 4 0 0 1 0-8 6 6 0 0 1 11 2 3 3 0 0 1 1 6H6zM7 17l-2 4m8-4-2 4m8-4-2 4"/>',
  shield: '<path d="M12 2l9 4v5c0 5-5 9-9 11-4-2-9-6-9-11V6zM8 11l3 3 5-6"/>',
  building: '<path d="M4 21V8l8-5 8 5v13M2 21h20M9 21v-6h6v6M9 10h.5M14.5 10h.5"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
  factory: '<path d="M3 21V10l6 4v-4l6 4V6h6v15H3zM7 17h.5M12 17h.5M17 17h.5"/>',
  calc: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M9 7h6M9 12h.5M12 12h.5M15 12h.5M9 16h.5M12 16h.5M15 16h.5"/>',
  book: '<path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zm0 0v14"/>',
  train:
    '<rect x="5" y="3" width="14" height="13" rx="3"/><path d="M5 11h14M9 20l-2 2M15 20l2 2M9 13.5h.5M15 13.5h.5"/>',
  scale:
    '<path d="M12 3v18M6 21h12M12 6H5m7 0h7M5 6l-2.5 6a3.5 3.5 0 0 0 5 0L5 6zm14 0l-2.5 6a3.5 3.5 0 0 0 5 0L19 6z"/>',
  heart:
    '<path d="M12 20.5C6 16.5 3 13.3 3 9.6 3 6.6 5.2 4.5 7.8 4.5c1.7 0 3.3.9 4.2 2.3.9-1.4 2.5-2.3 4.2-2.3 2.6 0 4.8 2.1 4.8 5.1 0 3.7-3 6.9-9 10.9z"/>',
}
const check = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l6 6L20 6"/></svg>'
const dotSvg =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="#fff" stroke="none"/></svg>'
function esc(s) {
  return String(s).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
  )
}
$('#fontBtn').onclick = (e) => {
  const big = document.documentElement.classList.toggle('big')
  e.currentTarget.setAttribute('aria-pressed', big)
  e.currentTarget.textContent = big ? '原字級' : '大字'
}
function openDrawer(html) {
  const dlg = $('#drawer')
  $('#drawerBody').innerHTML = html
  renderSubs()
  dlg.setAttribute('aria-labelledby', 'drawerTitle')
  if (!dlg.open) dlg.showModal()
  dlg.scrollTop = 0
  $('#drawerBody').scrollTop = 0
  $('#drawerClose').focus()
}
$('#drawerClose').onclick = () => $('#drawer').close()
$('#drawer').onclick = (e) => {
  if (e.target !== e.currentTarget) return
  const r = e.target.getBoundingClientRect()
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    e.target.close()
}
const docs = 'https://github.com/kcchien/ly-budget-board/blob/main/SOURCES.md'
const totals = 'https://ws.dgbas.gov.tw/001/Upload/461/relfile/11333/236582/b歲入歲出簡明比較分析表.pdf#page=1'
const ratings = 'https://ccw.org.tw/uploads/2026年/十月/第十一屆第五會期立委評鑑結果.jpg'
function link(label, url) {
  return `<a href="${esc(url)}" target="_blank" rel="noopener" aria-label="${esc(label)}（另開分頁）">${esc(label)}<svg class=action-icon viewBox=0,0,24,24 aria-hidden=true focusable=false><path d=M14,3H21V10M21,3L10,14M10,3H3V21H21V14 /></svg></a>`
}
function chartSource(b) {
  switch (b.closest('[id]').id) {
    case 'chartSpend':
    case 'chartRevenue':
      return link('主計總處 116 年度原編比較表第 1 頁', totals)
    case 'chartCut':
      return link('行政院 ' + b.dataset.chart, {
        '114減列': 'https://www.ey.gov.tw/File/6FCE14244CDFD481?A=C#page=1',
        '115減列': 'https://www.ey.gov.tw/Page/9277F759E41CCD91/7c278e63-b6b3-47c3-8177-1734bb5f0b9b',
        '115凍結': 'https://www.ey.gov.tw/File/F69CAB227DC1D5F4#page=4',
      }[b.dataset.chart])
    case 'chartLate':
      return link('預算法第 51 條', 'https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=T0020001')
    default:
      return link('立法院委員名單', 'https://www.ly.gov.tw/Pages/List.aspx?nodeid=109')
  }
}
/* charts */
const WARM = ['#f25122', '#171614', '#be3710', '#66615b', '#9b492b']
function chart(el, rows, unit) {
  const max = Math.max(...rows.map((r) => r[1]))
  el.innerHTML = rows
    .map(
      (r, i) =>
        `<button class="bar-row" data-chart="${esc(r[0])}" data-val="${r[1].toLocaleString()}${unit}" data-desc="${esc(r[2] || '')}"><span>${esc(r[0])}</span><span class="bar-track"><span class="bar-fill" style="display:block;width:${Math.max(3, (r[1] / max) * 100)}%;background:${r[3] || WARM[i % WARM.length]}"></span></span><b>${r[1].toLocaleString()}</b></button>`,
    )
    .join('')
}
chart(
  $('#chartSpend'),
  [
    ['社會福利', 11889, '健保、長照、津貼、普發現金等，最大宗。'],
    ['經濟發展', 7591, '產業、能源、交通建設等。'],
    ['國防', 6836, '按政事別統計。'],
    ['教育科學文化', 6134, '學校、研究、文化。'],
    ['其他政事', 6816, '一般政務、債務付息、地方補助等合計（總額扣除前四項）。'],
  ],
  '億元',
)
chart(
  $('#chartRevenue'),
  [
    ['稅課收入', 35220, '所得稅、營業稅等，近九成。'],
    ['營業盈餘及事業收入', 2771, '國營事業繳庫等。'],
    ['規費罰賠其他', 980, '規費、罰款、其他收入。'],
    ['財產收入', 295, '國有財產收益等。'],
  ],
  '億元',
)
chart(
  $('#chartLate'),
  [
    ['114年度', 52, '2024-11-30期限，2025-01-21三讀，逾期52天。'],
    ['115年度', 257, '2025-11-30期限，2026-08-14三讀，逾期257天。'],
    ['116年度', 28, '2026-11-30期限，截至12月28日尚未完成，已逾期28天。'],
  ],
  '天',
)
chart(
  $('#chartCut'),
  [
    ['114減列', 2076, '原編3兆1,325億減列2,076億。'],
    ['115減列', 480, '原編3兆350億減列480億。'],
    ['115凍結', 348, '凍結約348億。'],
  ],
  '億元',
)
chart(
  $('#chartSeats'),
  [
    ['國民黨', 52, '52席，未過半。', '#1f4fa3'],
    ['民進黨', 51, '51席，未過半。', '#1a9e4b'],
    ['民眾黨', 8, '8席，關鍵少數。', '#19b5b0'],
    ['無黨籍', 2, '高金素梅、陳超明。', '#999'],
  ],
  '席',
)
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-chart]')
  if (b)
    openDrawer(
      `<h2 id="drawerTitle">${esc(b.dataset.chart)}</h2><div class="nums"><div><b>${esc(b.dataset.val)}</b><span>金額／數量</span></div></div><p>${memberText(b.dataset.desc)}</p><p class="note">${chartSource(b)}</p><p>${link("換算方法與資料限制", docs)}</p>`,
    )
})
/* progress */
const STAGES = globalThis.CommitteeReview.stages
function progress(idx) {
  const known = Number.isInteger(idx) && idx >= 0 && idx < STAGES.length
  return `<div class="progress" role="img" aria-label="審查階段：${known ? STAGES[idx] : '未確認審查階段'}">${STAGES.map((s, i) => `<div class="seg ${known && i < idx ? 'done' : known && i === idx ? 'now' : ''}">${known && i < idx ? check : known && i === idx ? dotSvg : ''}</div>`).join('')}</div><div class="seg-labels">${STAGES.map((s) => `<span>${s}</span>`).join('')}</div>`
}
/* home committees */
$('#homeCommittees').innerHTML = B.committees
  .map(
    (c) =>
      `<button class="home-comm" data-committee="${c.slug}"><span class="hc-top"><span class="hc-name">${c.short}</span></span>${committeeSummary(c)}</button>`,
  )
  .join('')
/* board */
const COLS = [
  ['committee', '委員會審查中', '立委分組逐筆看', 'book'],
  ['consolidation', '彙整與協商', '整理結果、談爭議', 'talk'],
  ['third', '三讀通過', '院會已做決定', 'vote'],
  ['promulgated', '總統公布', '可查正式公布文件', 'notice'],
]
const billNames = {
  '116-general': ['116 年中央總預算', 'building'],
  '116-affiliated': ['116 年國營事業與基金', 'factory'],
  '115-general': ['115 年中央總預算（公務）', 'building'],
  '115-affiliated': ['115 年國營事業與基金', 'factory'],
  '115-supplementary': ['115 年中央追加預算', 'calc'],
  '114-general': ['114 年中央總預算', 'building'],
  '114-supplementary': ['114 年中央追加預算', 'calc'],
  '113-supplementary': ['113 年中央追加預算', 'calc'],
  'special-resilience': ['經濟、民生與國安韌性', 'heart'],
  'special-forward': ['前瞻基礎建設第 5 期', 'train'],
  'special-typhoon': ['丹娜絲颱風與豪雨重建', 'rain'],
  'special-mataian': ['花蓮馬太鞍溪災後重建', 'rain'],
  'special-defense': ['115 年國防採購', 'shield'],
}
function stamp(icon) {
  return `<span class="seal"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg></span>`
}
let stage = ''
function matchesBill(b, has) {
  return [b.title, b.type, b.summary, b.billNo, billNames[b.slug]?.[0] || ''].some(has)
}
function renderBoard() {
  const normalize = text => text.replaceAll('臺', '台').toLowerCase()
  const q = normalize($('#billSearch').value.trim())
  const matches = B.bills.filter(b => matchesBill(b, text => normalize(text).includes(q)))
  $$('#stageFilter button').forEach(button => {
    const id = button.dataset.stage
    button.setAttribute('aria-pressed', stage === id)
    button.querySelector('strong').textContent = matches.filter(b => !id || b.stage === id).length
  })
  const cards = COLS.filter(([id]) => !stage || stage === id).flatMap(([id, label]) =>
    matches.filter(b => b.stage === id).map(b => {
      const [name, icon] = billNames[b.slug] || [b.title, 'book']
      const step = COLS.findIndex(([key]) => key === id) + 1
      return `<button class="bill" data-bill="${b.slug}">
        <span class="slip">${stamp(icon)}<span>${b.type}<b>${name}</b></span></span>
        <span class="amt">${b.amount}</span>
        <span class="slip-end"><span class="pins" aria-hidden="true">${COLS.map((_, n) => '<svg viewBox=0,0,24,24 aria-hidden=true><circle cx=12 cy=12 r=5 fill='+ (n < step ? 'currentColor' : 'none') +' stroke=currentColor /></svg>').join(' ')}</span>${label}</span></button>`
    }))
  $('#boardCount').textContent = q || stage
    ? `顯示 ${cards.length} / ${B.bills.length} 張預算卡`
    : `收錄 ${B.bills.length} 張預算卡，對應 ${new Set(B.bills.map(b => b.billNo)).size} 個送審案號`
  $('#boardCols').innerHTML = cards.join('') || '<p>找不到預算案，試試其他關鍵字或選「全部」。</p>'
}
$('#stageFilter').innerHTML = [['', '全部', '按進度篩選'], ...COLS]
  .map(([id, label, hint, icon]) => `<button data-stage="${id}">${icon ? stamp(icon) : ''}<span>${label}<small>${hint}</small></span><strong></strong></button>`)
  .join('')
$('#stageFilter').onclick = (e) => {
  const button = e.target.closest('button')
  if (!button) return
  stage = button.dataset.stage
  renderBoard()
}
$('#billSearch').oninput = renderBoard
$('#showCharts').onclick = () => {
  $('#charts').focus()
  $('#charts').scrollIntoView()
}
renderBoard()
let official = null, statusReady
function statusText(b) {
  const status = official?.items?.[b.billNo]
  return status
    ? `${status}（${official.ok ? '擷取於' : '最新擷取失敗，保留至'}${localStamp(official.updatedAt,true)}）`
    : `${b.official}（${B.asOf} 整理）`
}
const milestone = {
  '行政院函送立法院': '行政院把下一年的收支計畫送到立法院。',
  '函送立法院': '行政院送來預算，請立委審查。',
  '一讀付委': '全體立委開會，決定把預算交給各組仔細看。',
  '分送各委員會': '8 個委員會按業務分工，分別審查。',
  '法定完成期限': '這是依法應審完的日期，實際進度要看三讀紀錄。',
  '委員會完成國防部預算初審': '外交及國防委員會先審完這部分，還有 40 案留待協商。',
  '普發現金先予動支決議': '同意先動用普發現金的經費，整份預算還沒三讀。',
  '初審保留送協商': '委員會把整案留給黨團繼續談。',
  '三讀': '立法院院會完成最後一讀。',
  '三讀通過': '立法院院會通過預算，接著等總統公布。',
  '覆議維持原決議': '行政院請立法院再考慮一次，結果沒有改變。',
  '總統公布': '預算正式公布。要查花了多少，還要看執行資料。',
}
function timeline(b) {
  const events = [...b.dates]
  if (b.deadline) events.push([b.deadline, '法定完成期限'])
  return `<ol class="events">${events.sort(([a], [b]) => a.localeCompare(b)).map(([date, name]) =>
    `<li class="${name === '法定完成期限' ? 'limit' : ''}">
      <time datetime="${date}">${date.slice(0,4)}<b>${date.slice(5).replace('-', '/')}</b></time>
      <span><b>${name}</b>${milestone[name] || ''}</span></li>`).join('')}</ol>`
}
function memberName(name, party) {
  return `<span class="member-name"><span class="dot p-${esc(party)}" role="img" aria-label="${esc(party)}" title="${esc(party)}"></span>${esc(name)}</span>`
}
function budgetReviewers() {
  return `<h3>116 年總預算的分組召委</h3>
    <p class="note"><a href="#class/calendar">第 11 屆第 6 會期</a>：選一組看誰審、何時審，或<a href="#party">看各黨席次</a>。</p>
    <div class="party-key">召委黨籍${[...new Set(B.committees.flatMap(c => c.conveners.map(([, party]) => party)))].map(party =>
      `<span><span class="dot p-${party}" aria-hidden="true"></span>${party}</span>`).join('')}</div>
    <div class="reviewers">${B.committees.map(c =>
      `<div><button data-committee="${c.slug}">${stamp(c.icon)}${c.short}</button><small>${c.conveners.map(([name, party]) => personButton(name, party)).join('')}</small></div>`).join('')}</div>`
}
function billDrawer(b) {
  const url = new URL(location.href)
  url.hash = 'board/' + b.slug
  if (location.href !== url.href) history.replaceState(null, '', url)
  openDrawer(`<p class="kicker">${b.type}；${COLS.find(([id]) => id === b.stage)[1]}</p><h2 id="drawerTitle">${b.title}</h2>
<div class="nums"><div><b>${b.amount}</b><span>${b.note}</span></div><div><b id="billStatus" data-slug="${b.slug}">${esc(statusText(b))}</b><span>立法院議案頁的狀態，可能比實際進度慢（編號 ${b.billNo}）</span></div></div>
<p class="note">看板和時間軸整理於 ${B.asOf}。${B.bills.filter((x) => x.billNo === b.billNo).length > 1 ? '此案號含多筆預算，各自的審查進度可能不同。' : ''}</p>
<p>${b.slug === '116-general' ? '政府規劃 2027 年要收多少、花多少。歲入是預計收到的錢，歲出是預計要花的錢。8 個委員會還在分組審查，國防預算也在這一案裡。' : b.summary}</p>
<h3>這案走到哪裡？</h3>${timeline(b)}
${b.slug === '116-general' ? budgetReviewers() : ''}
<p><a href="#agenda/${b.billNo}">看送審案的流程與分工</a></p><p><button class="watch" data-watch="${esc(b.title)}">關注預算案</button></p>
${b.slug === '115-general' ? '<p><a href="#case/walk">從這份預算挑 5 個真實案例，換你審審看</a></p>' : ''}
<h3>自己核對</h3>
<p>${link('立法院議案 ' + b.billNo, 'https://ppg.ly.gov.tw/ppg/bills/' + b.billNo + '/details')}</p>
${b.slug === '116-general' ? '<p>' + link('主計總處 歲入歲出第 1 頁', totals) + '</p>' : ''}
${b.refs.map(([label, href]) => '<p>' + link(label, href) + '</p>').join('')}
<p>${link('逐案對照與限制', docs + '#bills')}</p>
<button data-share-kind="board" data-share-id="${b.slug}" aria-expanded="false">分享預算卡</button>
<button id="copyBill">複製預算詳情連結</button><p role="status" id="copied"></p>`)
  $('#copyBill').onclick = async () => {
    const feedback = $('#copied')
    try {
      await navigator.clipboard.writeText(location.origin+'/share/board/'+b.slug)
      feedback.textContent = '已複製預算詳情連結。'
    } catch {
      feedback.textContent = location.origin+'/share/board/'+b.slug
    }
  }
}
$('#drawer').addEventListener('close', () => {
  if ($('#drawer').open || !location.hash.startsWith('#board/')) return
  history.replaceState(null, '', '#' + ($('[data-page]:not([hidden])')?.dataset.page || 'home'))
  document.activeElement.closest('[data-bill]')?.scrollIntoView({block:'nearest'})
})
/* committees */
const bookmark = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 3h12v18l-6-4-6 4z"/></svg>'
function committeeSummary(c) {
  const summary = globalThis.CommitteeReview.summary(c,globalThis.CommitteeReview.today())
  return `<span class="hc-status">${esc(summary.state)}</span><span class="committee-summary">${summary.records.map(r=>`<span><b>${esc(r.agency)}</b><span>${esc(r.status)}</span><small>${esc(r.scope)}</small></span>`).join('')}</span>${summary.records.every(r=>r.stage===null)?progress(null):''}<small class="summary-scope">${esc(summary.coverage)}</small>`
}
function agencyReviewList(c) {
  const allocationTable = 'https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/06/04/LCEWA01_110604_00255.pdf#page=3'
  const {records,coverage} = globalThis.CommitteeReview.summary(c,calendarDay())
  return `<section class="agency-reviews"><h4>各機關的預算審到哪了？</h4><p class="note review-context"><span>${esc(coverage)}</span><span>${link('立法院審查分配表',allocationTable)}</span><span>整理日期 <time datetime="${esc(B.committeeReviewedAt)}">${esc(B.committeeReviewedAt)}</time></span></p>${records.map(r=>`<div class="agency-review"><h5>${esc(r.agency)}</h5><dl class="review-fields"><div><dt>進度</dt><dd class="review-stage">${r.label}</dd></div>${r.talks ? '<div><dt>黨團協商</dt><dd>'+r.talks+'</dd></div>' : ''}</dl>${progress(r.stage)}${r.stage === null ? '<p class="note">未確認審查階段</p>' : ''}<dl class="review-fields"><div><dt>${r.dateLabel}</dt><dd><time datetime="${r.day}">${r.date}</time></dd></div><div><dt>適用範圍</dt><dd>${esc(r.scope)}</dd></div>${r.agenda ? '<div><dt>排定事項</dt><dd>'+esc(r.agenda)+'</dd></div>' : ''}</dl>${r.note ? '<p>'+esc(r.note)+'</p>' : ''}<dl class="review-fields"><div><dt>來源</dt><dd>${link(r.source,r.url)}</dd>${r.refs.map(([name,href])=>'<dd class="review-ref">'+link(name,href)+'</dd>').join('')}</div></dl></div>`).join('')}</section>`
}
let SCHEDULE = null
const meetingList = 'https://www.ly.gov.tw/Pages/MeetingList.aspx?nodeid=135'
const calendarDay = () => globalThis.CommitteeReview.today()
// 預覽站保留正式站 API 原文，另取部署時核對的議程，首頁與委員會共用。
const previewCalendar = location.hostname.endsWith('.ly-budget-board.pages.dev')
  ? fetch('/calendar.json',{signal:AbortSignal.timeout(8000)}).then(r=>r.ok?r.json():null).catch(()=>null)
  : null
function scheduleHtml(c,full=false) {
  const schedule=SCHEDULE
  const today=calendarDay()
  const unit=schedule?.committees?.[c.name]
  const span=schedule?.coverage
  if (!unit || !span || today>span.to || today<span.from) {
    const missing = `<p class="note">尚未取得這週的排審資料。 ${link('查立法院預報',meetingList)}</p>`
    return full ? missing : `<div class="budget-dates" role="group" aria-label="預算排審日期"><b>預算排審日期</b>${missing}</div>`
  }
  const items=schedule.meetings.filter(m=>m.unit===c.name && m.date>=today)
  const budgets=items.filter(m=>m.budget)
  const outdated=!schedule.ok || Date.now()-Date.parse(schedule.updatedAt)>4*3600000
  const hint=outdated?'尚未取得最新資料，以下是先前預報。':''
  const empty=budgets.length?'':outdated?'無法確認排審。':`截至 ${shortDay(span.to)}，已公布的議程未列本年度總預算。`
  if (!full) {
    const dates=[...new Set(budgets.map(m=>m.date))].map(d=>[d,budgets.some(m=>m.date===d && m.pending)?'，待核對':''])
    return `<div class="budget-dates" role="group" aria-label="預算排審日期">${hint?'<small>'+hint+'</small>':''}<b>預算排審日期</b>
      ${dates.length?dates.map(([d,wait])=>`<button data-committee="${c.slug}" aria-label="查看${c.short} ${shortDay(d)} 議程${wait}" data-day="${d}"><time datetime="${d}">${shortDay(d)}</time> <small>週${weekDay(d)}${wait}</small></button>`).join(''):esc(empty)}</div>`
  }
  return `<h3>開會預報</h3><p class="note">${hint}${empty}排進議程，還要看會後紀錄才知道結果。多日共用的議程，不代表每天都討論同一筆。</p>${removedNote(schedule.removed,schedule.meetings,c.name)}
    ${items.map(m=>`<div class="sitting" data-sitting="${m.date}">
      <div><b>${shortDay(m.date)} 週${weekDay(m.date)}</b> ${esc(m.time)} <strong>${m.budget?'含 116 年總預算':'其他議程'}</strong></div>
      <p>${memberText(m.title)}</p>${pendingNote(m)}
      <small>${esc(m.room)} ${m.chair?'召集人 '+memberText(m.chair,true):''}　${link('查議程',m.url)}</small></div>`).join('')}
    <p class="note">立法院議事網與 LYAPI 核對於 ${localStamp(schedule.updatedAt,true)}。 ${link('查最新預報',meetingList)}</p>`
}
function calendarNote() {
  const s=SCHEDULE
  if (!s?.coverage || calendarDay()>s.coverage.to) return '未取得預報時，不能判斷有沒有排審。'
  const pending=s.meetings.filter(m=>m.pending).length
  return `${s.preview?'Beta 部署時核對':'議程核對'}於 ${localStamp(s.updatedAt,true)}，${shortDay(s.coverage.from)} 至 ${shortDay(s.coverage.to)} 共列出 ${s.meetings.length} 場委員會會議${pending?`（${pending} 場待核對）`:''}，其中 ${s.meetings.filter(m=>m.budget).length} 場列有 116 年總預算。`
}
function partyBar(ms) {
  const c = {}
  ms.forEach((m) => (c[m.party] = (c[m.party] || 0) + 1))
  return `<div class="partybar" role="img" aria-label="黨派組成：${Object.entries(c)
    .map(([p, n]) => p + n + '人')
    .join('、')}">${Object.entries(c)
    .map(([p, n]) => `<span class="p-${p}" style="width:${(n / ms.length) * 100}%"></span>`)
    .join('')}</div><div class="note party-legend">${Object.entries(c)
    .map(([p, n]) => `<span><span class="dot p-${p}" aria-hidden="true"></span>${esc(p)} ${n} 人</span>`)
    .join('')}</div>`
}
function ccwMark(kind, example = false) {
  const excellent = kind === 'excellent'
  const session = B.ccw.session.match(/第\s*(\d+)\s*會期/)[1]
  const label = '公督盟' + B.ccw.session + (excellent ? '優秀立委' : '待觀察')
  return `<span class="badge ${excellent ? 'ccw ccw-medal' : 'watchb'}" ${example ? 'aria-hidden="true"' : 'role="img" aria-label="'+esc(label)+'"'}><span aria-hidden="true">${excellent ? esc(session) : '待觀察'}</span></span>`
}
function ccwBadge(name) {
  if (B.ccw.excellent.includes(name)) return ccwMark('excellent')
  if (B.ccw.watch.includes(name)) return ccwMark('watch')
  return ''
}
function ccwLegend() {
  return `<div class="note ccw-key"><p>公督盟${esc(B.ccw.session)}民間評鑑，和本案投票無關。${link('評鑑來源', 'https://ccw.org.tw/index.php/news/20261007')}</p><div class="ccw-examples"><span>${ccwMark('excellent', true)}優秀立委，數字代表會期</span><span>${ccwMark('watch', true)}<span class="sr-only">待觀察：</span>列入觀察名單</span></div></div>`
}
$('#ccwLegend').innerHTML = ccwLegend()
function conveners(c) {
  return c.conveners.map(([name,party])=>personButton(name,party,`<small>${party}</small>`)).join('')
}
$('#jumpCommittee').innerHTML=B.committees.map(c=>`<button data-jump="${c.slug}">${stamp(c.icon)}${c.short}</button>`).join('')
$('#jumpCommittee').onclick=e=>{
  const slug=e.target.closest('[data-jump]')?.dataset.jump
  if (!slug) return
  const card=$('#c-'+slug)
  card.focus({preventScroll:true})
  card.scrollIntoView({block:'start'})
}
function renderCommittees() {
  $('#calendarNote').textContent = calendarNote()
  const drawer=$('#drawerSchedule')
  if (drawer) drawer.innerHTML=scheduleHtml(B.committees.find(c=>c.slug===drawer.dataset.slug),true)
  $('#committeeList').innerHTML = B.committees
    .map((c) => {
      const ms = MEMBERS[c.slug] || []
      return `<article class="card committee" tabindex="-1" id="c-${c.slug}">
 <div class="c-head"><h3>${stamp(c.icon)}${c.name}</h3><button class="watch committee-watch" data-watch="${c.name}" aria-label="關注${c.name}" aria-pressed="false">${bookmark}<span>關注</span></button></div>
 <p class="committee-description">${c.money}</p>
 <div class="conveners"><span class="lab">召委</span>${conveners(c)}</div>
 <div class="committee-seats"><b>全體委員 ${ms.length} 人</b>${partyBar(ms)}</div>
 <div class="committee-entry"><button data-committee="${c.slug}">委員與議程</button><p class="filter-count note" hidden></p><div class="roster">
 <div class="members">${ms.map((m) => `<button class="member" data-member="${m.name}" aria-haspopup="dialog">${memberName(m.name, m.party)}${ccwBadge(m.name)}</button>`).join('')}</div>
 </div></div>
 <div class="committee-schedule">${scheduleHtml(c)}<p class="note">排定不代表已審，請再看會後紀錄。</p></div>
 ${agencyReviewList(c)}</article>`
    })
    .join('')
  applyMemberFilter()
  renderSubs()
}
function backToBill() {
  if (/^#agenda\/\d{15}$/.test(location.hash)) return '<button id="backIssue"><svg class=action-icon viewBox=0,0,24,24 aria-hidden=true focusable=false><path d=M18,12H6l6,-6M6,12l6,6 /></svg> 回本案</button>'
  const slug = location.hash.split('/')[1]
  return location.hash.startsWith('#board/') && B.bills.some(b => b.slug === slug)
    ? `<button data-bill="${slug}"><svg class=action-icon viewBox=0,0,24,24 aria-hidden=true focusable=false><path d=M18,12H6l6,-6M6,12l6,6 /></svg> 回預算案</button>` : ''
}
function committeeDrawer(c) {
  const ms = MEMBERS[c.slug] || []
  openDrawer(`${backToBill()}<div class="c-head"><span class="c-icon"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[c.icon]}</svg></span><h2 id="drawerTitle">${c.name}</h2></div>
<div class="conveners"><span class="lab">召委</span>${conveners(c)}</div>
<p>${c.money}</p>
<div><h3>全體委員（${ms.length}人）</h3><p class="note">選名字看立委資料。</p>${ccwLegend()}${partyBar(ms)}<div class="members">${ms.map((m) => `<button class="member" data-member="${m.name}" aria-haspopup="dialog">${memberName(m.name, m.party)}${ccwBadge(m.name)}</button>`).join('')}</div></div>
<div id="drawerSchedule" data-slug="${c.slug}">${scheduleHtml(c,true)}</div>
<div><p><b>主管機關：</b>${c.agencies.join('、')}</p></div>${agencyReviewList(c)}
<p><button class="watch" data-watch="${c.name}">關注委員會</button></p>
<button data-share-kind="committees" data-share-id="${c.slug}" aria-expanded="false">分享委員會</button>
<p class="note">名單來源：立法院議事系統委員會名單（第11屆第6會期）。點來源可查會議資料或報導。</p>${link('立法院議事系統','https://ppg.ly.gov.tw/')}`)
}
$('#drawer').addEventListener('close', () => {
  if ($('#drawer').open || !location.hash.startsWith('#committees/')) return
  const slug=location.hash.split('/')[1]
  history.replaceState(null,'','#committees')
  const card=$('#c-'+slug)
  card?.focus({preventScroll:true})
  card?.scrollIntoView({block:'nearest'})
})
function memberDrawer(name,day) {
  const m = people.get(name)
  if (!m) {
    openDrawer(`<h2 id="drawerTitle">${esc(name)}</h2>暫時無法載入資料卡。${link('查立法院名單','https://www.ly.gov.tw/Pages/List.aspx?nodeid=109')}`)
    return
  }
  const c = m.committee
  const title = `<h2 id="drawerTitle">${memberName(m.name,m.party)}${m.left ? '' : ccwBadge(m.name)}</h2>`
  const source = link('立法院個人頁與聯絡方式',m.profile || 'https://www.ly.gov.tw/Pages/List.aspx?nodeid=109')
  if (m.left) {
    openDrawer(`${backToBill()}${title}<p>第 11 屆前立委，任內黨籍 ${m.party}，全國不分區</p>
      <p>已於 ${m.left} 離職。這是過去的議案紀錄。</p>${source}`)
    return
  }
  const conv = c.conveners.some(([n])=>n===m.name)
  openDrawer(`${backToBill()} ${title}
    <div class="profile-meta metadata"><span>${esc(m.party)}</span><span>${esc(m.district || '選區未列')}</span></div>
    <p>第 11 屆第 6 會期，<button class="person" data-committee="${c.slug}"${day?' data-day="'+esc(day)+'"':''}>${c.name}</button> ${conv ? '召集委員' : '委員'}</p>
    <p>${source}</p>
    <div class="profile-links"><h3>公開社群與網站</h3>
      ${m.links && Object.keys(m.links).length ? socialLinks(m) : '<p>尚未核實公開帳號，不代表沒有。可從上方立法院個人頁查聯絡方式。</p>'}
      <div class="dir-meta"><span>${esc(m.checkedAt || B.asOf)} 整理</span>
      ${location.hash==='#directory' ? '' : '<a href="#directory">立委社群一覽</a>'}</div>
    </div>
    <p><b>公督盟${B.ccw.session}評鑑</b>，${B.ccw.excellent.includes(name) ? '優秀立委' : B.ccw.watch.includes(name) ? '待觀察' : '未列入優秀／待觀察名單'}</p>
    <p class="note">這是民間評鑑，和個別議案的投票無關。 ${link('看評鑑原圖',ratings)}</p>`)
}
document.addEventListener('click', (e) => {
  const bb = e.target.closest('[data-bill]')
  if (bb) billDrawer(B.bills.find((b) => b.slug === bb.dataset.bill))
  const cc = e.target.closest('[data-committee]')
  if (cc) {
    committeeDrawer(B.committees.find((c) => c.slug === cc.dataset.committee))
    if (cc.dataset.day) {
      const row=$('#drawerSchedule [data-sitting="'+cc.dataset.day+'"]')
      if (row) { row.tabIndex=-1; row.focus(); row.scrollIntoView({block:'center'}) }
    }
  }
  const mm = e.target.closest('[data-member]')
  if (mm) rosterReady.then(()=>memberDrawer(mm.dataset.member,mm.closest('[data-sitting]')?.dataset.sitting))
  const w = e.target.closest('[data-watch]')
  if (w) toggleWatch(w.dataset.watch, w)
})
/* search + filter */
let partyFilter = ''
$$('.filters button').forEach(
  (b) =>
    (b.onclick = () => {
      partyFilter = b.dataset.party
      $$('.filters button').forEach((x) => x.setAttribute('aria-pressed', x === b))
      applyMemberFilter()
    }),
)
$('#memberSearch').oninput = applyMemberFilter
function applyMemberFilter() {
  const q = $('#memberSearch').value.trim()
  let shown = 0
  $$('#committeeList .member').forEach((btn) => {
    const m = Object.values(MEMBERS)
      .flat()
      .find((x) => x.name === btn.dataset.member)
    const ok = (!q || normalizeMember(btn.dataset.member).includes(normalizeMember(q))) && (!partyFilter || (m && m.party === partyFilter))
    btn.style.display = ok ? '' : 'none'
    if (ok) shown++
  })
  $('#memberResult').textContent = q || partyFilter ? `找到 ${shown} 位委員` : ''
  $$('#committeeList .committee').forEach((card) => {
    card.querySelector('.roster').hidden = false
    const count = [...card.querySelectorAll('.member')].filter(b => b.style.display !== 'none').length
    const tally = card.querySelector('.filter-count')
    tally.hidden = !q && !partyFilter
    tally.innerHTML = `<span>符合篩選 ${count} 人</span><span>全體 ${card.querySelectorAll('.member').length} 人</span><span>席次條列全體。</span>`
    const any = count > 0
    card.style.display = any ? '' : 'none'
    $('#jumpCommittee [data-jump="'+card.id.slice(2)+'"]').hidden=!any
  })
}
/* classroom */
function signs(id, links) {
  $(id).innerHTML = links.map(([icon, href, title, hint]) =>
    `<a href="${href}">${stamp(icon)}<span>${title}<small>${hint}</small></span></a>`).join('')
}
signs('#whoLinks', [
  ['vote', '#party', '各黨有幾席？', '席次、召委與政黨立場'],
  ['talk', '#act', '我也能發聲嗎？', '找立委、旁聽或提議'],
  ['globe', '#directory', '立委社群一覽', '找社群帳號和個人網站'],
])
signs('#studyLinks', [
  ['book', '#budget', '讀一段院會紀錄', '交報告就能解凍嗎？'],
  ['calc', '#school', '算算校舍補強費', '兩份提案能加起來嗎？'],
  ['talk', '#act', '我能做什麼？', '把問題交給立委'],
])
const lifeCycle = [
  ['calc', '編列', '行政院提出明年的收支計畫。'],
  ['book', '一讀付委與分組審查', '全體立委開會，把預算交給各組。審查時立委問、官員答，叫做詢答。'],
  ['talk', '彙整與協商', '財政委員會整理各組結果。談不攏的提案可先保留，讓黨團再談。'],
  ['vote', '二讀、三讀', '二讀討論細節，還能修改內容。三讀決定整份預算過不過。'],
  ['notice', '公布與執行', '總統公布後，機關按規定使用經費。'],
  ['scale', '決算與審核', '政府整理實際收支，審計部再查帳。'],
]
$('#classGrid').innerHTML = `
  <section class="money-lab">
    <div><h2>同樣是 20 萬，刪掉跟凍結差在哪？</h2>
    <p>假設校舍修繕編了 100 萬。選一種決議，看看剩下多少。</p>
    <div class="actions" role="group" aria-label="試算修繕預算"><button>照列</button><button>刪減 20 萬</button><button>凍結 20 萬</button></div></div>
    <div id="demo" aria-live="polite"></div>
  </section>
  <p>如果立法院只要求機關交一份進度報告，這種要求可寫在「主決議」裡。要看原文有沒有另外限制用錢。</p>
  <h2>一筆總預算，從提案到查帳</h2>
  <ol class="cycle">${lifeCycle.map(([icon, title, text], i) =>
    `<li>${stamp(icon)}<h3>0${i+1}　${title}</h3><p>${text}</p></li>`).join('')}</ol>
  <h3>新聞說「出委」就是通過了嗎？</h3><p>「出委員會」指委員會審完，接下來還有院會審議。看到「審竣」也要看是誰審完。</p>
  <div class="grid2"><section class="card"><h3>逾期會停擺嗎？</h3>
    <p>總預算應在年度開始前一個月審完。來不及時，部分原有計畫仍可繼續，新計畫原則上要等預算通過，法律另有例外。</p>
    ${link('預算法第 51、54 條', 'https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=T0020001')}</section>
    <section class="card"><h3>哪裡能查原文？</h3><p>想核對一則新聞，先找提案，再對照決議。如果兩者不同，也可以回看會議現場。</p>
    <div class="actions">${link('預算監督平台', 'https://watchmoney.ccw.org.tw/')}${link('立法院決議', 'https://ppg.ly.gov.tw/')}${link('議事影音', 'https://ivod.ly.gov.tw/')}</div></section></div>
  <a href="#board">到看板查 116 年收支，看看哪一項規模最大</a>`
const demoButtons = $$('.money-lab button')
function compare(index) {
  demoButtons.forEach((b,i) => b.setAttribute('aria-pressed', i === index))
  $('#demo').innerHTML = `<b>預算留了 ${index === 1 ? 80 : 100} 萬</b>
    <div class="blocks" data-mode="${index}" aria-hidden="true">${'<i></i>'.repeat(10)}</div>
    每格 10 萬。${['原案通過，100 萬都保留。','空白的 2 格刪掉了，只剩 80 萬。','斜線的 2 格還在預算裡。80 萬可按計畫用，另 20 萬要先符合決議條件。'][index]}`
}
demoButtons.forEach((b, i) => b.onclick = () => compare(i))
compare(2)
/* participation: source links and review date belong to each receiving channel. */
const ACT = [
  {tag:'審查中', title:'直接找立委陳情', intro:'先說清楚年度、機關、案號與希望改變的事，再找選區立委、審查委員、召委或黨團。', groups:[
    {name:'立法院與立委辦公室', text:'站內名錄協助找人；公開辦公室電話與服務處以立法院個人頁為準。陳情不等於委員已提案或承諾採納。', links:[['立委名錄','#directory'],['審查委員與召委','#committees'],['立委服務處','https://www.ly.gov.tw/Pages/List.aspx?nodeid=109'],['黨團窗口','https://www.ly.gov.tw/Pages/List.aspx?nodeid=125']]},
  ]},
  {tag:'正式管道', title:'向立法院請願', intro:'請願須提出請願書，寫明請願事項、理由與法定資料並簽章，依官方說明以書面函寄。', groups:[
    {name:'立法院收文窗口', text:'郵寄：100220 臺北市中正區中山南路 1 號，立法院收。請願不保證採納，也不能直接改變預算；一般電子郵件不能代替此書面程序。', links:[['請願送件方式','https://www.ly.gov.tw/Pages/Detail.aspx?nodeid=217&pid=37529'],['請願審查程序','https://www.ly.gov.tw/Pages/List.aspx?nodeid=152']]},
    {name:'立法院總機', text:'不確定收件或應備文件時，請總機轉請願收文承辦單位。這是查詢電話，並非電話請願。', links:[['02-2358-5858','tel:+886223585858'],['總機與地址來源','https://www.ly.gov.tw/Pages/List.aspx?nodeid=130']]},
  ]},
  {tag:'表達意見', title:'公聽會、旁聽與影音', intro:'表達意見、進場旁聽和觀看影音是三種不同的參與方式。', groups:[
    {name:'公聽會主辦委員會', text:'到會議區選「公聽會」，開啟該場公告與開會通知單，再向通知單上的承辦窗口詢問書面意見或出席方式。各場規定不同，沒有全院統一的意見送件表單，也不保證可發言。', links:[['公聽會公告','https://ppg.ly.gov.tw/ppg/#section-2'],['委員會聯絡窗口','https://www.ly.gov.tw/Pages/List.aspx?nodeid=126']]},
    {name:'立法院議事處會務科', text:'官方說明適用民眾團體，不據此推定個人旁聽資格。申請前先電洽會務科安排時間，於三個上班日前附申請表及名冊，以傳真或備函申請。傳真：02-2358-5112。官方說明連到的預約頁實為國會參訪，請勿當作旁聽申請入口。', links:[['旁聽申請說明','https://www.ly.gov.tw/Pages/Detail.aspx?nodeid=217&pid=37540'],['會務科 02-2358-5738','tel:+886223585738']]},
    {name:'立法院 IVOD', text:'直播與隨選影音供觀看、核對發言，不受理請願、陳情或旁聽申請。', links:[['會議影音','https://ivod.ly.gov.tw/']]},
  ]},
  {tag:'行政端', title:'要求行政機關回應', intro:'公共政策提議與個別陳情分開辦理。先選擇你希望機關處理的事項。', groups:[
    {name:'公共政策網路參與平臺', text:'提議須先檢核，進入附議後 60 天內達 5,000 份才成案。範圍限行政院及所屬機關業務，不能要求立法院表決；成案須回應，不代表政策必定實施。提議、附議須依平臺完成登入與驗證。', links:[['提議入口','https://join.gov.tw/idea/propose/search'],['附議中的提議','https://join.gov.tw/idea/index'],['提議範圍','https://join.gov.tw/faq/detail/c80465b3-b1d0-463d-b09f-d5c22aa9163c']]},
    {name:'主管機關首長信箱', text:'由「找首長」選主管機關，再依該信箱的受理範圍與驗證程序陳情。不是在提議留言區留言就完成陳情。', links:[['各部會陳情信箱','https://join.gov.tw/govcontact/index']]},
  ]},
  {tag:'違法失職', title:'向監察或審計機關陳情', intro:'依問題性質選受理機關，具體敘明事實與證據。受理不代表已認定違法。', groups:[
    {name:'監察院', text:'針對公務人員違法失職或政府機關行為提出陳情；私人糾紛不屬監察對象。網路陳情須註冊及驗證信箱；有保密需求時，官方建議改用書面或親至受理中心。入口可能要求網站驗證，無法開啟時可郵寄至 100216 臺北市忠孝東路一段 2 號監察院收，需保密請加註「保密」。', links:[['監察院陳情信箱','https://cybsbox.cy.gov.tw/CYBSBoxSSL/complaint/desc'],['受理範圍與保密方式','https://cybsbox.cy.gov.tw/CYBSBoxSSL/complaint/descConfirm']]},
    {name:'審計部', text:'「全民監督」受理政府財務效能不彰、財務違法失職及其他財務監督事項；須於 120 小時內點選確認信。審計法令諮詢及興革意見請改用該頁所列「審計建言」。', links:[['審計部全民監督','https://www.audit.gov.tw/p/423-1000-6.php?Lang=zh-tw'],['信箱諮詢 02-2392-7799','tel:+886223927799']]},
  ]},
  {tag:'長期監督', title:'公民參與與選務資訊', intro:'民間監督與政府選務由不同機構辦理。', groups:[
    {name:'公民監督國會聯盟（民間團體）', text:'志工招募頁提供倡議與影音等參與方式；評鑑參與及招募梯次請向公督盟確認。這不是政府受理窗口。', links:[['公督盟志工參與','https://ccw.org.tw/donation/volunteer'],['02-2367-1571','tel:+886223671571'],['ccw@ccw.org.tw','mailto:ccw@ccw.org.tw']]},
    {name:'中央選舉委員會（政府機關）', text:'查選舉、罷免表單與選務聯絡資訊；實際資格、期限及送件窗口依各項公告辦理。瀏覽資訊不等於完成登記或連署。', links:[['中選會選務服務','https://web.cec.gov.tw/central/menu/6']]},
  ]},
]
function actLink([label, href]) {
  const external = href.startsWith('https:')
  return `<a href="${href}"${external ? ' target="_blank" rel="noopener"' : ''}>${label}${external ? '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17 17 7M7 7h10v10"/></svg><span class="sr-only">（另開分頁）</span>' : ''}</a>`
}
$('#actGrid').innerHTML = ACT.map((a, i) => `<article class="card" aria-labelledby="act-title-${i}">
  <p class="kicker">${a.tag}</p><h2 id="act-title-${i}">${a.title}</h2><p>${a.intro}</p>
  ${a.groups.map(g => `<section aria-label="${g.name}"><h3>${g.name}</h3><p>${g.text}</p><ul>${g.links.map(link => `<li>${actLink(link)}</li>`).join('')}</ul></section>`).join('')}
  <p class="note">來源：上列機構原始頁。最後查核 <time datetime="2026-12-21">2026-12-21</time>。</p>
</article>`).join('')
/* subscriptions via Pages Functions + KV */
const storage = {
  get(key) {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value)
      return true
    } catch {
      return false
    }
  },
}
const online = location.protocol !== 'file:'
try { localStorage.removeItem('lybb-id') } catch {}
let mySubs = [],
  pending = false,
  saved = true,
  revision = 0
function parseItems(items) {
  return Array.isArray(items) ? items.filter((x) => typeof x === 'string').slice(0, 100) : []
}
// 別的分頁可能剛改過清單，用之前都重讀。瀏覽器存不進資料時，以手上的清單為準。
function latestSubs() {
  try {
    const items = saved && JSON.parse(storage.get('lybb-subs'))
    if (Array.isArray(items)) return parseItems(items)
  } catch {}
  return mySubs
}
function renderSubs() {
  if ($('#watchChanges')) showChanges()
  $('#myWatch').innerHTML = mySubs.length
    ? mySubs
        .map((item) => {
          const key = Object.keys(topics).find((k) => topics[k][0] === item)
          const bill = B.bills.find((b) => b.title === item)
          const committee = B.committees.find((c) => c.name === item)
          const issue = item.match(/^議案 (\d{15}) /)
          const label = issue ? issueLink(issue[1],item) : key
            ? `<a href="#${key}">${esc(item)}</a><p>${reminders[key]}</p>`
            : bill
              ? `<button data-bill="${bill.slug}">${esc(item)}</button>`
              : committee
                ? `<button data-committee="${committee.slug}">${esc(item)}</button>`
                : esc(item)
          return `<li>${label} <button data-watch="${esc(item)}">取消關注</button></li>`
        })
        .join('')
    : '<li>還沒有關注項目。點開生活議題或議案就能加入。</li>'
  $$('[data-watch]').forEach((b) => {
    const active = mySubs.includes(b.dataset.watch)
    if (b.classList.contains('committee-watch')) {
      b.innerHTML = bookmark + '<span>' + (active ? '已關注' : '關注') + '</span>'
      b.setAttribute('aria-label', (active ? '取消關注' : '關注') + b.dataset.watch)
      // 同步期間保留鍵盤焦點；toggleWatch 的 pending 檢查阻擋重複送出。
      b.setAttribute('aria-disabled', pending)
    } else {
      b.textContent = active ? '取消關注' : '關注'
      b.setAttribute('aria-label', (active ? '取消關注' : '關注') + b.dataset.watch)
    }
    b.setAttribute('aria-pressed', active)
    b.disabled = pending && !b.classList.contains('committee-watch')
  })
}
async function loadSubs() {
  mySubs = latestSubs()
  renderSubs()
  // 以這台裝置已存的清單為準，避免舊版升級或快取延遲時被空清單覆蓋。
  if (!online || storage.get('lybb-subs') !== null || storage.get('lybb-unsynced') === '1') return
  try {
    const r = await fetch('/api/subscribe', {headers:{'X-Watch':'1'}, cache:'no-store', signal:AbortSignal.timeout(10000)})
    const d = await r.json()
    if (!revision && r.ok && d.ok && Array.isArray(d.items) && d.items.length) {
      mySubs = parseItems(d.items)
      storage.set('lybb-subs', JSON.stringify(mySubs))
      renderSubs()
    }
  } catch {}
}
addEventListener('storage', (e) => {
  if (e.key !== 'lybb-subs') return
  // 還在路上的雲端副本已經過時，不再採用。
  revision++
  mySubs = latestSubs()
  renderSubs()
})
// 先取消前一則提示的計時，新提示才不會被提早清掉。
function showNotice(box, text, ms) {
  clearTimeout(box.timer)
  box.textContent = text
  if (ms) box.timer = setTimeout(() => {
    box.textContent = ''
  }, ms)
}
async function toggleWatch(item, btn) {
  if (pending) return
  const feedback = btn.closest('dialog') ? $('#drawerNotice') : $('#notice')
  // 照讀者看到的按鈕決定加入或取消，只把這一項套用到最新清單。
  const adding = !mySubs.includes(item)
  const others = latestSubs().filter((x) => x !== item)
  if (adding && others.length >= 100) {
    showNotice(feedback, '最多可關注 100 項，請先取消一項。')
    return
  }
  revision++
  mySubs = adding ? [...others, item] : others
  if (item.startsWith('議案 ') && adding) {
    const a = agenda?.rows.find(r=>r.id===item.split(' ')[1])
    if (a) rememberRecord(a)
  }
  saved = storage.set('lybb-subs', JSON.stringify(mySubs))
  storage.set('lybb-unsynced', '1')
  pending = true
  renderSubs()
  let message = saved ? '關注清單已存在本機。' : '清單只在本次瀏覽期間保留。'
  try {
    if (online) {
      const r = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'X-Watch': '1' },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ items: mySubs }),
      })
      if (r.ok && (await r.json()).ok) {
        storage.set('lybb-unsynced', '0')
        message = '已更新關注清單。'
      }
    }
  } catch {
  } finally {
    pending = false
    renderSubs()
    showNotice(feedback, message, 3000)
  }
}
async function loadStatus() {
  const note = $('#updateNote')
  note.textContent = '未連上官方資料快取，顯示 ' + B.asOf + ' 整理的內容。'
  if (location.protocol === 'file:') return
  try {
    const response = await fetch('/api/status',{signal:AbortSignal.timeout(8000)})
    if (!response.ok) return
    const d = await response.json()
    if (response.headers.has('X-Agenda-Stale')) { d.ok=false; if (d.schedule) d.schedule.ok=false }
    if (d.schedule?.coverage) {
      SCHEDULE = d.schedule
      renderCommittees()
    }
    if (!d.updatedAt) return
    official = d
    showUpdateTime()
    if (agenda) renderIssues()
    const date = new Date(d.updatedAt)
    const warning = !d.ok ? '更新失敗。' : Date.now() - date > 36 * 3600000 ? '快取可能過期。' : ''
    note.textContent =
      warning +
      '立法院議案狀態上次擷取於 ' +
      localStamp(d.updatedAt,true) +
      '。委員會排審另列於各委員會。'
    const status = $('#billStatus')
    if (status) status.textContent = statusText(B.bills.find((b) => b.slug === status.dataset.slug))
  } catch {}
}
function renderRatings() {
  $('#ccwBox').innerHTML =
  `<p><b>${B.ccw.session}</b>：優秀立委30名、待觀察4名（${B.ccw.watch.map(n=>personButton(n)).join('、')}），優秀黨團幹部從缺。</p><p>${B.ccw.excellentNote}</p><p>${B.ccw.stats}</p><p class="note">這是公民監督國會聯盟的民間評鑑（含質化指標與資訊揭露門檻），與官方事實分開呈現，公布有時間差。委員會分組採第 6 會期，評鑑採${esc(B.ccw.session)}。</p><p>${link("完整評鑑原圖", ratings)}；${link("公督盟說明", "https://ccw.org.tw/index.php/news/20261007")}</p><details><summary>查 30 位優秀立委</summary><p>${B.ccw.excellent.map(n=>personButton(n)).join('、')}</p></details>`
}
async function init() {
  renderRatings()
  loadSubs()
  if (previewCalendar) previewCalendar.then(s=>{
    if (!s?.coverage || SCHEDULE) return
    SCHEDULE={...s,preview:true}
    renderCommittees()
  })
  statusReady = loadStatus()
  try {
    MEMBERS = window.inlineMembers || (await (await fetch('members.json', {signal:AbortSignal.timeout(8000)})).json())
    indexMembers()
    renderCommittees()
    setupDirectory()
    if ($('#q')?.value) results()
  } catch {
    $('#dirCount').textContent = $('#memberResult').textContent = '未能載入名單，請重新整理。'
  }
}
