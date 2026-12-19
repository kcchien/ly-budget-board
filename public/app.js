const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)]
const B = window.BOARD
let MEMBERS = {}
const ICONS = {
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
  $('#drawerClose').focus()
}
$('#drawerClose').onclick = () => $('#drawer').close()
$('#drawer').onclick = (e) => {
  if (e.target !== e.currentTarget) return
  const r = e.target.getBoundingClientRect()
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    e.target.close()
}
const docs = 'https://github.com/kcchien/ly-budget-board/blob/beta/SOURCES.md'
const totals = 'https://ws.dgbas.gov.tw/001/Upload/461/relfile/11333/236582/b歲入歲出簡明比較分析表.pdf#page=1'
const ratings = 'https://ccw.org.tw/uploads/2026年/十月/第十一屆第五會期立委評鑑結果.jpg'
function link(label, url) {
  return `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)} ↗</a>`
}
function chartSource(b) {
  switch (b.closest('[id]').id) {
    case 'chartSpend':
    case 'chartRevenue':
      return link('主計總處・116 年度原編比較表第 1 頁', totals)
    case 'chartCut':
      return link('行政院・' + b.dataset.chart, {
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
    ['116年度', 19, '2026-11-30期限，截至12月19日尚未完成，已逾期19天。'],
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
      `<h2 id="drawerTitle">${esc(b.dataset.chart)}</h2><div class="nums"><div><b>${esc(b.dataset.val)}</b><span>金額／數量</span></div></div><p>${esc(b.dataset.desc)}</p><p class="note">${chartSource(b)}</p><p>${link("換算方法與資料限制", docs)}</p>`,
    )
})
/* progress */
const STAGES = ['詢答（問答）', '處理提案', '初審完成／待協商', '審竣送院會']
function progress(idx) {
  return `<div class="progress" role="img" aria-label="審查階段：${STAGES[idx]}">${STAGES.map((s, i) => `<div class="seg ${i < idx ? 'done' : i === idx ? 'now' : ''}">${i < idx ? check : i === idx ? dotSvg : ''}</div>`).join('')}</div><div class="seg-labels">${STAGES.map((s) => `<span>${s}</span>`).join('')}</div>`
}
/* home committees */
$('#homeCommittees').innerHTML = B.committees
  .map(
    (c) =>
      `<button class="home-comm" data-committee="${c.slug}"><span class="hc-top"><span class="hc-name">${c.short}</span><span class="hc-status">${c.status}</span></span>${progress(c.stageIdx)}</button>`,
  )
  .join('')
/* board */
const COLS = [
  ['committee', '委員會審查中'],
  ['consolidation', '彙整與協商'],
  ['third', '三讀通過'],
  ['promulgated', '總統公布'],
]
let stage = ''
function matchesBill(b, q) {
  return [b.title, b.type, b.summary, b.billNo].some((v) => v.includes(q))
}
function renderBoard() {
  const q = $('#billSearch').value.trim()
  $$('#stageFilter button').forEach((b) => b.setAttribute('aria-pressed', stage === b.dataset.stage))
  $('#boardCols').innerHTML =
    COLS.filter(([id]) => !stage || stage === id)
      .map(([id, label]) => {
        const items = B.bills.filter((b) => b.stage === id && matchesBill(b, q))
        if (!items.length) return ''
        return `<div class="col"><h3>${label} <span class="count">${items.length} 案</span></h3>${items.map((b) => `<button class="bill" data-bill="${b.slug}"><b>${b.title}</b><span class="amt">${b.amount}</span><span>${b.type}</span></button>`).join('')}</div>`
      })
      .join('') || '<p>沒有符合的預算案。試試其他關鍵字或切換階段。</p>'
}
$('#stageFilter').innerHTML = [['', '全部'], ...COLS]
  .map(([id, label]) => `<button data-stage="${id}">${label}</button>`)
  .join('')
$('#stageFilter').onclick = (e) => {
  if (e.target.matches('button')) {
    stage = e.target.dataset.stage
    renderBoard()
  }
}
$('#billSearch').oninput = renderBoard
renderBoard()
let official = null
function statusText(b) {
  const status = official?.items?.[b.billNo]
  return status
    ? `${status}（${official.ok ? '擷取於' : '最新擷取失敗，保留至'}${new Date(official.updatedAt).toLocaleDateString('zh-TW', { timeZone: 'Asia/Taipei' })}）`
    : `${b.official}（${B.asOf} 整理）`
}
function billDrawer(b) {
  const url = new URL(location.href)
  url.hash = 'board/' + b.slug
  if (location.href !== url.href) history.replaceState(null, '', url)
  openDrawer(`<p class="kicker">${b.type} · ${COLS.find(([id]) => id === b.stage)[1]}</p><h2 id="drawerTitle">${b.title}</h2>
<div class="nums"><div><b>${b.amount}</b><span>${b.note}</span></div><div><b id="billStatus" data-slug="${b.slug}">${esc(statusText(b))}</b><span>送審提案欄位，可能落後最新進度（編號 ${b.billNo}）</span></div></div>
<p class="note">看板與下列摘要整理於 ${B.asOf}。${B.bills.filter((x) => x.billNo === b.billNo).length > 1 ? '多張卡片共用此案號，官方狀態無法分辨個別項目。' : ''}</p>
<p>${b.summary}</p><h3>關鍵日期</h3><ul class="list">${b.dates.map((d) => `<li><b>${d[0]}</b> ${d[1]}</li>`).join('')}${b.deadline ? `<li><b>${b.deadline}</b> 法定完成期限</li>` : ''}</ul>
<p><button class="watch" data-watch="${esc(b.title)}">關注這個預算案</button></p>
${b.slug === '115-general' ? '<p><a href="#case/walk">從這份預算挑 5 個真實案例，換你審審看 →</a></p>' : ''}
<h3>自己核對</h3>
<p>${link('立法院議案 ' + b.billNo, 'https://ppg.ly.gov.tw/ppg/bills/' + b.billNo + '/details')}</p>
${b.slug === '116-general' ? '<p>' + link('主計總處・歲入歲出第 1 頁', totals) + '</p>' : ''}
${b.refs.map(([label, href]) => '<p>' + link(label, href) + '</p>').join('')}
<p>${link('逐案對照與限制', docs + '#bills')}</p>
<button id="copyBill">複製本案網址</button><p role="status" id="copied"></p>`)
  $('#copyBill').onclick = async () => {
    const feedback = $('#copied')
    try {
      await navigator.clipboard.writeText(url.href)
      feedback.textContent = '已複製本案網址。'
    } catch {
      feedback.textContent = url.href
    }
  }
}
$('#drawer').addEventListener('close', () => {
  if ($('#drawer').open || !location.hash.startsWith('#board/')) return
  history.replaceState(null, '', '#' + ($('[data-page]:not([hidden])')?.dataset.page || 'home'))
  document.activeElement.closest('[data-bill]')?.scrollIntoView({block:'nearest'})
})
/* committees */
let SCHEDULE = null
function scheduleHtml(c) {
  const extra = c.slug === 'finance'
    ? '<p>人工補查・' + link('2026-12-23 財政委員會議程', 'https://ppg.ly.gov.tw/ppg/sittings/2026121897/details?meetingDate=115%2F12%2F23') + '，預告不代表已議決。</p>'
    : ''
  const sc = SCHEDULE && SCHEDULE.committees && SCHEDULE.committees[c.name]
  if (!sc || (!sc.last && !sc.next))
    return extra + `<p class="note">自動資料未取得符合條件的議程，不代表沒有排審。以下為 ${B.asOf} 人工整理。</p><p><b>最近排審：</b>${c.recent}</p><p><b>下一步：</b>${c.next}</p>`
  const fmt = (x) => (x ? `${x.date} ${esc(x.summary)}` : esc(c.recent) + '（人工查證）')
  const upd = SCHEDULE.updatedAt
    ? new Date(SCHEDULE.updatedAt).toLocaleDateString('zh-TW', { timeZone: 'Asia/Taipei' })
    : ''
  return extra + `<p><b>最近排審：</b>${fmt(sc.last)}</p><p><b>下一次排審：</b>${sc.next ? fmt(sc.next) : '自動篩選未找到，仍可能有排審'}</p><p class="note">${SCHEDULE.ok ? '排審資料' : '排審更新失敗，顯示上次資料'}（立法院開放資料 dataset 46＋42，更新：${upd}）；審查結果仍以人工查證為準。</p>`
}
function partyBar(ms) {
  const c = {}
  ms.forEach((m) => (c[m.party] = (c[m.party] || 0) + 1))
  return `<div class="partybar" role="img" aria-label="黨派組成：${Object.entries(c)
    .map(([p, n]) => p + n + '人')
    .join('、')}">${Object.entries(c)
    .map(([p, n]) => `<span class="p-${p}" style="width:${(n / ms.length) * 100}%"></span>`)
    .join('')}</div><p class="note">${Object.entries(c)
    .map(([p, n]) => `<span class="dot p-${p}"></span>${p} ${n}人`)
    .join('　')}</p>`
}
function ccwBadge(name) {
  if (B.ccw.excellent.includes(name)) return '<span class="badge ccw">公督盟優秀</span>'
  if (B.ccw.watch.includes(name)) return '<span class="badge watchb">公督盟待觀察</span>'
  return ''
}
function renderCommittees() {
  $('#committeeList').innerHTML = B.committees
    .map((c) => {
      const ms = MEMBERS[c.slug] || []
      return `<article class="card committee" id="c-${c.slug}">
 <div class="c-head"><span class="c-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[c.icon]}</svg></span><h3>${c.name}</h3></div>
 <p class="status">${c.status}</p>${progress(c.stageIdx)}
 <div class="conveners"><span class="lab">召委</span>${c.conveners.map((v) => `<span><span class="dot p-${v[1]}"></span><b>${v[0]}</b><br><span class="note">${v[1]}</span></span>`).join('')}</div>
 <p>${c.money}</p><div>${partyBar(ms)}</div>
 <details class="roster"><summary>看委員名單與民間評鑑</summary><p class="note">委員共 ${ms.length} 人，點名字看細節。依本期名單對照上期公督盟評鑑：優秀 ${ms.filter((m) => B.ccw.excellent.includes(m.name)).length} 人、待觀察 ${ms.filter((m) => B.ccw.watch.includes(m.name)).length} 人（${B.ccw.session}民間評鑑）。</p>
 <div class="members">${ms.map((m) => `<button class="member" data-member="${m.name}" data-c="${c.slug}"><span class="dot p-${m.party}"></span>${m.name}${ccwBadge(m.name)}</button>`).join('')}</div>
 </details><details><summary>審查進度與下一次排審</summary><ul class="list">${c.progress.map((p) => `<li>${p}</li>`).join('')}</ul>
 ${scheduleHtml(c)}<p><b>主管機關：</b>${c.agencies.join('、')}</p></details>
 <p><button data-committee="${c.slug}">看委員會細節</button> <button class="watch" data-watch="${c.name}">關注</button></p></article>`
    })
    .join('')
  applyMemberFilter()
  renderSubs()
}
function committeeDrawer(c) {
  const ms = MEMBERS[c.slug] || []
  openDrawer(`<div class="c-head"><span class="c-icon"><svg viewBox="0 0 24 24">${ICONS[c.icon]}</svg></span><h2 id="drawerTitle">${c.name}</h2></div>
<p class="status">${c.status}</p>${progress(c.stageIdx)}
<div class="conveners"><span class="lab">召委</span>${c.conveners.map((v) => `<span><span class="dot p-${v[1]}"></span><b>${v[0]}</b>（${v[1]}）</span>`).join('')}</div>
<p>${c.money}</p><div><h3>目前進度</h3><ul class="list">${c.progress.map((p) => `<li>${p}</li>`).join('')}</ul>
${scheduleHtml(c)}<p><b>主管機關：</b>${c.agencies.join('、')}</p></div><div><h3>全體委員（${ms.length}人）</h3>${partyBar(ms)}<div class="members">${ms.map((m) => `<button class="member" data-member="${m.name}" data-c="${c.slug}"><span class="dot p-${m.party}"></span>${m.name}${ccwBadge(m.name)}</button>`).join('')}</div></div>
<p><button class="watch" data-watch="${c.name}">關注這個委員會</button></p>
<p class="note">名單來源：立法院議事系統委員會名單（第11屆第6會期）；進度來源：中央社、自由時報等公開報導與IVOD會議預報，查證日2026-12-19。</p><a href="https://ppg.ly.gov.tw/" target="_blank" rel="noopener">查立法院議事原文</a>`)
}
function memberDrawer(name, slug) {
  const c = B.committees.find((x) => x.slug === slug)
  const m = (MEMBERS[slug] || []).find((x) => x.name === name)
  if (!m) return
  const conv = c.conveners.some((v) => v[0] === name)
  openDrawer(`<h2 id="drawerTitle"><span class="dot p-${m.party}"></span>${name}${ccwBadge(name)}</h2>
 <ul class="list"><li><b>黨派：</b>${m.party}</li><li><b>委員會：</b>${c.name}</li><li><b>是否召委：</b>${conv ? '是，本會期召集委員' : '否'}</li>
 <li><b>民間評鑑：</b>${B.ccw.excellent.includes(name) ? '公督盟' + B.ccw.session + '優秀立委' : B.ccw.watch.includes(name) ? '公督盟' + B.ccw.session + '待觀察' : '未列入優秀／待觀察名單'}（民間團體評鑑，非官方結論）</li></ul>
 <p class="note">名單來源：立法院議事系統。</p><p><a href="https://www.ly.gov.tw/Pages/List.aspx?nodeid=109" target="_blank" rel="noopener">查立委資料與聯絡方式</a>　<a href="${ratings}" target="_blank" rel="noopener">公督盟第 5 會期原圖</a></p>`)
}
document.addEventListener('click', (e) => {
  const bb = e.target.closest('[data-bill]')
  if (bb) billDrawer(B.bills.find((b) => b.slug === bb.dataset.bill))
  const cc = e.target.closest('[data-committee]')
  if (cc) committeeDrawer(B.committees.find((c) => c.slug === cc.dataset.committee))
  const mm = e.target.closest('[data-member]')
  if (mm) memberDrawer(mm.dataset.member, mm.dataset.c)
  const w = e.target.closest('[data-watch]')
  if (w) toggleWatch(w.dataset.watch, w)
})
/* search + filter */
let partyFilter = ''
$$('.filters button').forEach(
  (b) =>
    (b.onclick = () => {
      partyFilter = b.dataset.party
      $$('.filters button').forEach((x) => x.classList.toggle('on', x === b))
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
    const ok = (!q || btn.dataset.member.includes(q)) && (!partyFilter || (m && m.party === partyFilter))
    btn.style.display = ok ? '' : 'none'
    if (ok) shown++
  })
  $('#memberResult').textContent = q || partyFilter ? `找到 ${shown} 位委員` : ''
  $$('#committeeList .committee').forEach((card) => {
    card.querySelector('.roster').open = Boolean(q || partyFilter)
    const any = [...card.querySelectorAll('.member')].some((b) => b.style.display !== 'none')
    card.style.display = any ? '' : 'none'
  })
}
/* ccw */
$('#ccwBox').innerHTML =
  `<p><b>${B.ccw.session}</b>：優秀立委30名、待觀察4名（柯建銘、謝龍介、林德福、丁學忠），優秀黨團幹部從缺。</p><p>${B.ccw.excellentNote}</p><p>${B.ccw.stats}</p><p class="note">這是公民監督國會聯盟的民間評鑑（含質化指標與資訊揭露門檻），與官方事實分開呈現，公布有時間差。委員會分組採第 6 會期，評鑑採第 5 會期。</p><p>${link("完整評鑑原圖", ratings)} · ${link("公督盟說明", "https://ccw.org.tw/index.php/news/20261007")}</p><details><summary>查 30 位優秀立委</summary><p>${B.ccw.excellent.join("、")}</p></details>`
/* classroom */
const CLASS = [
  [
    '預算的一生',
    '行政院編列 → 送立法院 → 一讀付委（交委員會）→ 8組分工審查 → 財政委員會彙整 → 朝野協商 → 院會二讀、三讀 → 總統公布 → 執行 → 審計部查決算。就像家庭預算：先寫計畫、全家討論、定案後照著花、年底對帳。',
  ],
  [
    '錢去哪了？',
    '116年度歲出3兆9,266億：社會福利30.3%最大，經濟發展19.3%、國防17.4%、教育科學文化15.6%。很多是法律規定的義務支出（年金、健保撥補、地方補助），能自由刪減的空間比想像中小。',
  ],
  [
    '刪減、凍結、主決議差在哪？',
    '刪減：錢直接拿掉。凍結的錢仍列在預算內，須符合決議條件才能用。主決議：立法院的正式要求。附帶決議／建請：建議性質，拘束力較弱。統刪：不逐項、整體砍一個額度。',
  ],
  [
    '名詞小字典',
    '付委：交給委員會審查。出委員會（出委）：委員會這關審完送下一關，是口語簡稱，不代表通過。審竣：審查完畢。保留：談不攏，先留著送協商。詢答：立委問、官員答。召委：召集委員，負責排審。',
  ],
  [
    '誰負責什麼？',
    '行政院與主計總處編預算；召委排審；黨團協商談保留案；立法院長召集協商；院會表決；總統公布；審計部事後查帳。預算案由行政院提出，沒有黨派；負責的是審查端的召委與黨團。',
  ],
  [
    '逾期會怎樣？',
    '預算法規定總預算應於年度開始前一個月完成審議。若未依限完成，新增計畫與新興資本支出原則上要等審完才能用，經立法院同意等情形有例外。詳見<a href="https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=T0020001">預算法第 54 條</a>。',
  ],
  [
    '常見迷思',
    '迷思一：凍結會減少預算總額嗎？凍結只限制動用，有些決議還要求取得同意。迷思二：提案刪很多等於真的刪很多。要看初審與三讀結果。迷思三：預算沒過政府就停擺。延續性經費可先動支，但新計畫受影響。',
  ],
  [
    '查證工具箱',
    '先看<a href="https://watchmoney.ccw.org.tw/">預算監督平台</a>的提案，再到<a href="https://ppg.ly.gov.tw/">立法院議事系統</a>查決議。若想聽現場怎麼說，可查<a href="https://ivod.ly.gov.tw/">議事影音</a>。',
  ],
]
$('#classGrid').innerHTML = CLASS.map(
  ([q, answer]) => `<details><summary>${q}</summary><p>${answer}</p></details>`,
).join('')
/* participation */
const ACT = [
  [
    '審查中',
    '直接找立委陳情',
    '找選區立委、審該預算的委員會委員與召委、或各黨團，透過服務處、電話、信箱、社群陳情。範例寫法：「116年度國防部某筆經費編列X億元，我認為問題在……，希望委員在審查時要求……」。具體金額加理由，比泛泛反對有用。',
  ],
  [
    '正式管道',
    '向立法院請願',
    '依請願法檢具請願書，委員會負責審查人民請願書。但請願不具拘束力，多函轉相關機關參考，比較像留下正式紀錄。',
  ],
  [
    '表達意見',
    '公聽會與旁聽',
    '委員會審查得舉行公聽會，發言多由邀請，可向召委推薦人選或提交書面意見。院會有民眾旁聽席可申請；平常可用IVOD盯排審現場。',
  ],
  [
    '行政端',
    '公共政策網路參與平臺',
    '提議60天內5,000份附議成案，權責機關必須公開回應。範圍限行政院所屬機關，管不到立法院；適合要求部會說明或調整計畫。',
  ],
  ['違法失職', '監察院與審計部', '公務員違法失職向監察院陳情；預算執行與決算問題向審計部反映。'],
  [
    '長期監督',
    '公民評鑑與選舉',
    '公民監督國會聯盟做立委評鑑，民眾可參與公民評鑑質詢影片。最後手段是選舉與罷免；預算事項不在公投範圍內。',
  ],
]
$('#actGrid').innerHTML = ACT.map(
  (a) => `<div class="card"><p class="kicker">${a[0]}</p><h3>${a[1]}</h3><p>${a[2]}</p></div>`,
).join('')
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
const clientId = storage.get('lybb-id') || crypto.randomUUID?.()
const online = location.protocol !== 'file:' && clientId && storage.set('lybb-id', clientId)
let mySubs = [],
  pending = false,
  revision = 0
function parseItems(items) {
  return Array.isArray(items) ? items.filter((x) => typeof x === 'string').slice(0, 100) : []
}
function renderSubs() {
  $('#myWatch').innerHTML = mySubs.length
    ? mySubs
        .map((item) => {
          const key = Object.keys(topics).find((k) => topics[k][0] === item)
          const bill = B.bills.find((b) => b.title === item)
          const committee = B.committees.find((c) => c.name === item)
          const label = key
            ? `<a href="#${key}">${esc(item)}</a><p>${reminders[key]}</p>`
            : bill
              ? `<button data-bill="${bill.slug}">${esc(item)}</button>`
              : committee
                ? `<button data-committee="${committee.slug}">${esc(item)}</button>`
                : esc(item)
          return `<li>${label} <button data-watch="${esc(item)}">取消關注</button></li>`
        })
        .join('')
    : '<li>還沒有關注項目。點開生活議題或預算案就能加入。</li>'
  $$('[data-watch]').forEach((b) => {
    const active = mySubs.includes(b.dataset.watch)
    b.textContent = active ? '取消關注' : '關注'
    b.setAttribute('aria-pressed', active)
    b.disabled = pending
  })
}
async function loadSubs() {
  try {
    mySubs = parseItems(JSON.parse(storage.get('lybb-subs')))
  } catch {}
  renderSubs()
  if (!online || storage.get('lybb-unsynced') === '1') return
  try {
    const r = await fetch('/api/subscribe?id=' + encodeURIComponent(clientId))
    const d = await r.json()
    if (!revision && r.ok && d.ok && Array.isArray(d.items)) {
      mySubs = parseItems(d.items)
      storage.set('lybb-subs', JSON.stringify(mySubs))
      renderSubs()
    }
  } catch {}
}
async function toggleWatch(item, btn) {
  if (pending) return
  revision++
  mySubs = mySubs.includes(item) ? mySubs.filter((x) => x !== item) : [...mySubs, item]
  const persisted = storage.set('lybb-subs', JSON.stringify(mySubs))
  storage.set('lybb-unsynced', '1')
  pending = true
  renderSubs()
  let message = persisted ? '關注清單已存在本機。' : '清單只在本次瀏覽期間保留。'
  try {
    if (online) {
      const r = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: clientId, items: mySubs }),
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
    const feedback = btn.closest('dialog') ? $('#drawerNotice') : $('#notice')
    feedback.textContent = message
    setTimeout(() => {
      feedback.textContent = ''
    }, 3000)
  }
}
async function loadStatus() {
  const note = $('#updateNote')
  note.textContent = '未連上官方資料快取，顯示 ' + B.asOf + ' 整理的內容。'
  if (location.protocol === 'file:') return
  try {
    const response = await fetch('/api/status')
    if (!response.ok) return
    const d = await response.json()
    if (d.schedule) {
      SCHEDULE = d.schedule
      renderCommittees()
    }
    if (!d.updatedAt) return
    official = d
    const date = new Date(d.updatedAt)
    const warning = !d.ok ? '更新失敗。' : Date.now() - date > 36 * 3600000 ? '快取可能過期。' : ''
    note.textContent =
      warning +
      '立法院議案狀態上次擷取於 ' +
      date.toLocaleString('zh-TW', { timeZone: 'Asia/Taipei' }) +
      '。委員會排審另列於各委員會。'
    const status = $('#billStatus')
    if (status) status.textContent = statusText(B.bills.find((b) => b.slug === status.dataset.slug))
  } catch {}
}
async function init() {
  loadSubs()
  loadStatus()
  try {
    MEMBERS = window.inlineMembers || (await (await fetch('members.json')).json())
    renderCommittees()
    if ($('#q')?.value) results()
  } catch {
    $('#memberResult').textContent = '未能載入名單，請重新整理。'
  }
}
