const main = $('#main')
const topics = {
  rent: [
    '租金補貼',
    '錯過 115 年度租金補貼，116 年度何時能申請？',
    '國土署公告',
    '租屋 租金 房租 租補 租房 住宅 補貼 房客',
  ],
  nightshift: [
    '夜班津貼',
    '醫院發的津貼，跟政府獎勵是同一筆嗎？',
    '衛福部 115 年計畫',
    '夜班 護理 醫療 津貼 醫院 健保 護士',
  ],
  school: [
    '校舍耐震補強',
    '兩人各提刪 2 億，最後少了多少？',
    '虛構教學案例',
    '學校 校園 校舍 教育 耐震 地震 補強 國中 高中 甲委員 乙委員',
  ],
  budget: [
    '115 年度總預算',
    '凍結後，交了報告就能用嗎？',
    '立法院院會紀錄',
    '凍結 解凍 報告 總預算 協商 決議 立法院 動支',
  ],
}
let query = '',
  previous = '',
  focusId = '',
  position = 0
const reminders = {
  rent: '115 年 12 月 31 日下午 5 時截止。116 年 1 月 1 日上午 9 時起至 12 月 31 日下午 5 時受理。',
  nightshift: '115 年計畫至 12 月 31 日，116 年是否延續待查。請核對院方薪資通知。',
  school: '模擬 12 月 5 日部分解凍，仍凍結 1.5 億。下次決議未定。',
  budget: '115 年 8 月 14 日議事紀錄。動用條件須查個別決議。',
}
function rows(keys, watch = false) {
  return keys
    .map(
      (k) =>
        `<a class="row" id="item-${k}" href="#${k}"><div class="line"><b>${topics[k][0]}</b><span class="pill">${topics[k][2]}</span></div>${watch ? reminders[k] : topics[k][1]}</a>`,
    )
    .join('')
}
function results() {
  query = $('#q').value
  const typed = query.trim()
  const q = typed.replace(/\s/g, '')
  // 首頁把輸入的詞連成一句比對。有簡稱時，另外用全名連一句，兩句都查。
  const {terms, note} = searchTerms(typed)
  const phrases = Array.from({length:Math.max(...terms.map(words => words.length))}, (_, i) =>
    terms.map(words => words[Math.min(i, words.length - 1)]).join(''))
  const plain = text => issueSearchText(text).replace(/\s/g, '')
  const has = text => phrases.some(phrase => plain(text).includes(phrase))
  // 「這句話提到哪些詞」只看讀者打的字。全名裡的「教育」「醫療」不是讀者要找的主題。
  const mentions = text => phrases[0].includes(plain(text))
  const near = text => has(text) || mentions(text)
  const keys =
    q.includes('急診') && !q.includes('夜班')
      ? []
      : Object.keys(topics).filter((k) => !q || has(topics[k][0]) || topics[k][3].split(' ').some(near))
  const matches = []
  const parent = $(q ? '#lookup' : '#lessons')
  if ($('#results').parentElement !== parent) parent.prepend($('#results'))
  if (q) {
    if (['無人機','資通電軍','訓練型無人機採購'].some(near))
      matches.push('<a class="row" href="#topic/drone">議題預算試辦：無人機預算，誰在審？</a>')
    for (const e of brief?.focus?.events || []) {
      if ([e.label,...e.tags].some(near))
        matches.push(`<a class="row" href="#topic/${e.id}">近期焦點：${esc(e.label)}</a>`)
    }
    for (const t of brief?.topics || []) {
      if ([t.label,t.question,...t.tags,...t.terms].some(near) || t.terms.some(term => phrases.some(phrase => phrase.includes(plain(term)))))
        matches.push(`<a class="row" href="#topic/${t.id}">議題：${esc(t.label)}（${t.total} 個案號）</a>`)
    }
    for (const [id, words] of [
      ['defense', ['國防預算', '國防部', '631', '馬文君', '458', '林楚茵', '215.8']],
      ['ratings', ['公督盟', '優秀立委', '評鑑', '待觀察']],
    ]) {
      const card = document.getElementById(id)
      if (has(card.textContent) || words.some(mentions))
        matches.push(`<a class="row" href="#party/${id}">政黨脈絡：${card.querySelector('h3').textContent}</a>`)
    }
    for (const c of caseList) {
      if ([c.name, c.title, c.tag, c.use, c.issue, c.bill].some(has) || mentions(c.name))
        matches.push(`<a class="row" href="#case/${c.slug}">真實案例：${c.title}</a>`)
    }
    for (const lesson of lessons) {
      if ([lesson.name, lesson.title, ...lesson.terms.split(' ')].some(near))
        matches.push(`<a class="row" href="#class/${lesson.id}">公民教室：${lesson.title}</a>`)
    }
    B.bills
      .filter((b) => matchesBill(b, has))
      .forEach((b) => matches.push(`<button data-bill="${b.slug}">預算案：${b.title}</button>`))
    for (const c of B.committees) {
      if ([c.name, ...c.agencies].some(has))
        matches.push(`<button data-committee="${c.slug}">${c.name}</button>`)
      for (const m of MEMBERS[c.slug] || [])
        if (normalizeMember(m.name).includes(normalizeMember(q)) || normalizeMember(q).includes(normalizeMember(m.name)))
          matches.push(
            `<button data-member="${m.name}" aria-haspopup="dialog">${memberName(m.name, m.party)}<span class="metadata"><span>${m.party}</span><span>${c.short}委員會</span></span></button>`,
          )
    }
  }
  const count = keys.length + matches.length
  $('#results').innerHTML =
    `<div class="line"><h2>${q ? '找到 ' + count + ' 筆相關內容' : '從生活看預算'}</h2>${q ? '<button id="clear">清除搜尋</button>' : '<a href="#class">立法院入門</a>'}</div>
 ${note ? `<p class="note">${note}。</p>` : ''}
 ${q ? `<a class="row" href="#agenda/search?${new URLSearchParams({q:typed})}">到議案看板搜尋「${esc(typed)}」</a>` : ''}
 <div class="matches">${matches.join('')}</div>
 ${count ? rows(keys) : '<p>站內教學和人物沒有符合的結果，可改查上方議案看板。</p>'}`
  if ($('#clear'))
    $('#clear').onclick = () => {
      $('#q').value = ''
      results()
      $('#q').focus()
    }
}
const questions = [
  [
    '提案刪 2 億，預算就少了 2 億嗎？',
    ['少了 2 億', '還不能確定'],
    1,
    '提案可能撤回、合併或修改。要知道最後減了多少，得查決議。',
    'school',
    '試算校舍補強經費',
  ],
  [
    '預算凍結後，交了報告就一定能花嗎？',
    ['一定可以', '要看決議'],
    1,
    '有的決議還要求取得同意。找找原文有沒有「經同意」這幾個字。',
    'budget',
    '讀一段真實決議',
  ],
  [
    '委員會完成初審，全案還要送院會嗎？',
    ['還要', '已經通過了'],
    0,
    '一個委員會完成自己的部分，全案仍須經過院會審議。',
    'board',
    '看看各案進度',
  ],
]
function quiz(index) {
  const [q, options, answer, why, k, label] = questions[index]
  $('#quiz').innerHTML = `<div class="line"><b>猜一題</b><b>0${index + 1} / 03</b></div><h2>${q}</h2>
 <div class="actions">${options.map((o) => `<button>${o}</button>`).join('')}</div><div id="why" role="status"></div>`
  $$('#quiz button').forEach(
    (b, i) =>
      (b.onclick = () => {
        $$('#quiz .actions button').forEach((x) => x.setAttribute('aria-pressed', x === b))
        $('#why').innerHTML =
          `<p><b>${i === answer ? '答對了！' : '再想一下。'}</b>${why}</p><div class="line"><a href="#${k}">${label}</a><button id="nextQuiz">${index === 2 ? '再玩一次' : '下一題'}</button></div>`
        $('#nextQuiz').onclick = () => {
          quiz((index + 1) % questions.length)
          $('#quiz button').focus()
        }
      }),
  )
}
const caseList = window.budgetCases
function caseLesson(slug) {
  const item = caseList.find(c => c.slug === slug) || caseList[0]
  const index = caseList.indexOf(item)
  const next = caseList[(index + 1) % caseList.length]
  const pdf = item.pdf
  const record = item.record || (item.minutes && 'https://ppg.ly.gov.tw/ppg/PublicationOfficialGazettes/download/communique1/final/pdf/' + item.minutes + '.pdf#page=' + item.page)
  const choices = ['照原案通過', '凍結一部分，要求說明', '減少編列金額', '資料不足，先不決定']
  main.innerHTML = `<article class="hearing">
    <a class="back" href="#home"><svg class=action-icon viewBox=0,0,24,24 aria-hidden=true focusable=false><path d=M18,12H6l6,-6M6,12l6,6 /></svg> 回首頁</a>
    <p><a href="#freezes">查五案凍結金額與理由</a></p>
    <div class="case-tabs" aria-label="切換真實案例">${caseList.map(c =>
      `<a href="#case/${c.slug}" ${c === item ? 'aria-current="page"' : ''}>${c.name}</a>`).join('')}</div>
    <div class="case-heading"><b>真實預算練習　0${index + 1} / 0${caseList.length}</b>　115 年度：${item.tag}</div>
    <h1>${item.title}</h1>
    <p>${item.use}</p>
    ${item.slug === 'walk' ? '<p><a href="#evidence">直接查這筆錢的證據與缺口</a></p>' : ''}
    <div class="case-note">
      <b>五案都曾凍結。你覺得理由充分嗎？</b>
      <p>這組案例不能代表全部預算。AI 依立法院文件選案、摘要和出題，未經獨立人工審稿。</p>
      <p>下面兩段都出自同一份機關報告。決議和事後答覆可以對照，不能當成兩份獨立證據。${link('怎麼核對？', docs + '#practice')}</p>
    </div>
    <div class="case-voices">
      <div><h2>審查時問了什麼？</h2><p>${item.issue.replace('徐巧芯',personButton('徐巧芯'))}</p>${link('決議摘要第 ' + item.issuePage + ' 頁', pdf + '#page=' + item.issuePage)}</div>
      <div><h2>機關後來怎麼答？</h2><p>${item.reply}</p>${link('機關報告第 ' + item.replyPage + ' 頁', pdf + '#page=' + item.replyPage)}</div>
    </div>
    <section id="vote"><h2 tabindex="-1">如果是你，這筆錢該怎麼審？</h2>
    <p>不計分、不記名。選完對照凍結的金額和條件，再想想有沒有更好的做法。</p>
    <p class="note">照列就保留原金額。凍結是有條件才能用，減列則是把金額減少。</p>
    <div class="vote-options">${choices.map(label => `<button aria-pressed="false">${label}</button>`).join('')}</div>
    <button class="skip">不選，直接看決議</button></section>
    <section id="decisionResult" hidden>
      <p id="yourChoice"></p><p id="reflection"></p><h2 tabindex="-1">${item.slug === 'uniform' ? '定額服裝費凍結' : '立法院決定凍結'} ${item.amount}</h2>
      <p>這筆錢仍在預算裡，符合條件後才能用。${item.condition}</p>
      <p class="note">${item.slug === 'uniform'
        ? '案名只列決議編號，程式無法核對金額。請比對' + link('陸軍報告第 3 頁', pdf + '#page=3') + '。'
        : '2026 年 12 月 19 日核對，凍結金額與立法院案名相符。'} ${link('看核對範圍', docs + '#practice')}</p>
      <h3>後來呢？</h3>
      <p>${item.date}機關發函送出報告。${item.outcome}</p>
      <p class="note">查到 2026 年 12 月 19 日。未核實個別支出或最終成效。</p>
      <div class="case-links">${link('函文與完整報告', pdf)}
      ${link('立法院審議進度', 'https://ppg.ly.gov.tw/ppg/bills/' + item.bill + '/details')}
      ${record ? link(record.endsWith('.doc') ? '委員會處理結果（Word，約 26 MB）' : `委員會處理結果（PDF${item.size ? '，約 ' + item.size + ' MB' : ''}）`, record) : ''}</div>
      <div class="box"><b>換你追問：AI 出題</b><p>${item.follow}</p></div>
      <div class="actions"><button id="revise">回去改選</button><a href="#case/${next.slug}">下一案：${next.name}</a></div>
      <p><a href="#board/115-general">回看 115 年度總預算</a></p>
    </section></article>`
  const options = $$('.vote-options button')
  const result = $('#decisionResult')
  $('#vote').onclick = e => {
    const chosen = e.target.closest('button')
    if (!chosen) return
    options.forEach(b => b.setAttribute('aria-pressed', b === chosen))
    $('#yourChoice').textContent = options.includes(chosen) ? '你的選擇　' + chosen.textContent : '直接看決議'
    $('#reflection').textContent = [
      '如果保留全部金額，你會用什麼方式追蹤成效？',
      '如果先凍結，你會要求機關交出什麼證據才放行？',
      '如果直接減少預算，你會先確認哪些服務可能受影響？',
      '還缺哪一份證據，會讓你改變決定？',
    ][options.indexOf(chosen)] || ''
    result.hidden = false
    $('#decisionResult h2').focus({preventScroll:true})
    result.scrollIntoView({block:'start'})
  }
  $('#revise').onclick = () => {
    result.hidden = true
    $('#vote h2').focus({preventScroll:true})
    $('#vote').scrollIntoView({block:'start'})
  }
}

const journey = [
  ['提出', '行政院先把明年想做的事和需要的錢列成清單，送到立法院。', '<path d="M5 2h10l4 4v16H5zM14 2v5h5M8 11h8m-8 4h8m-8 4h5"/>'],
  ['審查', '立委分成 8 組，各組叫「委員會」。其中一組先審完，整份預算還沒過關。', '<circle cx="10" cy="10" r="7"/><path d="m15 15 7 7M7 10h6M10 7v6"/>'],
  ['彙整', '財政委員會把各組的結果整理在一起。大家談不攏的地方，可能要請各黨團派代表再談。', '<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>'],
  ['三讀', '全體立委開會作最後決定。三讀通過，才知道立法院同意花多少錢。', '<path d="M5 12l5 5L20 6M3 21h18"/>'],
  ['公布', '總統公布預算後，還要看各筆經費的使用條件。例如被凍結的錢，得先解凍才能用。', '<path d="M2 9h5l13-6v16L7 13H2zM7 9v4l2 8H5l-2-8"/>'],
]
function home() {
  main.innerHTML = `<div class="hero">
 <div class="mast"><span>立法院議案看板</span><i></i><a href="#class">立法院入門</a></div>
 <div class="intro"><h1><span>今天國會</span><br><em>忙</em>什麼？</h1>
 <p>從你在意的事，查到誰提案、審到哪一步。</p>
 <form class="search"><input id="q" aria-label="搜尋生活議題、法案、預算案或立委" type="search" maxlength="200" placeholder="搜議題、法案、預算、立委"><button>搜尋</button></form>
 <div class="tags">${['租屋', '夜班津貼', '校舍', '總預算'].map((x) => '<button>' + x + '</button>').join('')}</div></div>
 <img src="parliament.svg" alt="" class="street"></div>
 <div id="lookup"></div>
 <section class="journey">
 <div class="line"><h2>116 年度總預算</h2><small>整理於 ${B.asOf}</small></div>
 <ol aria-label="總預算審議流程">${journey.map(([name,,icon], i) =>
   `<li ${i === 1 ? 'aria-current="step"' : ''}><button data-journey="${i}" aria-pressed="${i === 1}"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>${name}<small>${i === 0 ? '已完成' : i === 1 ? '進行中' : '未到'}</small></button></li>`).join('')}</ol>
 <div class="journey-note"><p aria-live="polite"><b>委員會審查中</b>${journey[1][1]}</p><a href="#board/116-general">看這筆預算</a></div>
 </section>
 <a class="case-start" href="#freezes"><span>115 年度</span><b>哪些預算曾被凍結？</b><span>查 5 案金額與理由</span></a>
 <div id="front"><p role="status">正在整理國會焦點與議程…</p><a href="#agenda">直接看全部議案</a></div>
 <a class="case-start" href="#case/walk"><span>換你審預算</span><b>這筆錢，你會先問什麼？</b><span>試審 5 個凍結案</span></a>
 <div class="grid"><div id="lessons"><div id="results" aria-live="polite"></div>
 <details><summary>這些主題怎麼選？</summary>四個教學主題依序帶你查期限、辨識同名給付、核對併案和閱讀決議。生活議題依教學目的選取，沒有按政黨或點閱數排名。搜尋是關鍵字比對，不能判斷新聞真偽。</details></div>
 <div><aside id="quiz"></aside><a class="play" href="#game"><span><b>換你當市長</b><br>10 枚籌碼，3 回合。你會怎麼分？</span></a></div></div>`
  $$('.journey button').forEach((btn, i) => btn.onclick = () => {
    $$('.journey button').forEach(b => b.setAttribute('aria-pressed', b === btn))
    $('.journey-note p').innerHTML = '<b>' + ['行政院提出', '委員會審查中', '彙整與協商', '院會三讀', '總統公布'][i] + '</b>' + journey[i][1]
  })
  quiz(0)
  showFront()
  $('#q').value = query
  results()
  function show() {
    results()
    $('#results').scrollIntoView()
    $('#results h2').tabIndex = -1
    $('#results h2').focus({ preventScroll: true })
  }
  $('.search').onsubmit = (e) => {
    e.preventDefault()
    show()
  }
  $('#q').oninput = results
  $$('.tags button').forEach(
    (b) =>
      (b.onclick = () => {
        $('#q').value = b.textContent
        show()
      }),
  )
}
const events = [
  ['颱風掀開教室屋頂', '加固校舍', '學生改到活動中心上課'],
  ['流感讓急診人數增加', '加開夜診', '病人等待時間拉長'],
  ['暴雨沖斷公車路線', '安排接駁車', '通勤族得繞路'],
  ['新學期突然多了兩班', '增設教室', '新生暫借其他教室'],
  ['偏鄉巡診車故障', '派出支援醫療隊', '山區巡診延期'],
  ['跨年人潮塞滿車站', '加開夜間公車', '旅客排隊候車'],
]
const areas = ['校舍', '醫院', '公車']
const areaIcons = [
  '<path d="M2 10 12 3l10 7M5 9v12h14V9M10 21v-6h4v6"/><circle cx="12" cy="10" r="1.5"/>',
  '<path d="M4 21V4h16v17H4Zm5-11h6m-3-3v6M10 21v-5h4v5"/>',
  '<rect x="4" y="3" width="16" height="16" rx="3"/><path d="M4 12h16M7 19v2m10-2v2M8 15h1m6 0h1"/>',
]
let game
function start(hard = false) {
  game = { hard: hard === true, round: 1, history: [], scores: [], total: 0, bonus: [0, 0, 0], last: -1 }
  next()
}
function next() {
  const g = game
  g.phase = 'plan'
  g.refund = false
  g.cost = [2, 2, 2]
  g.cost[Math.floor(Math.random() * 3)]++
  if (g.hard && g.round === 3) g.cost[Math.floor(Math.random() * 3)]++
  const safe = g.last < 0 ? Math.floor(Math.random() * 3) : g.last
  g.bets = [0, 1, 2].filter((i) => i !== safe)
  g.extra = [2, 3, 4][g.round - 1]
  g.money = g.cost.map((n, i) => n - g.bonus[i])
  g.up = -1
  draw()
}
function reserve() {
  return 10 - game.money.reduce((a, b) => a + b, 0)
}
function draw() {
  const g = game,
    plan = g.phase === 'plan',
    finished = g.phase === 'end',
    end = finished && g.round === 3
  main.innerHTML = `<article class="city"><div class="line"><h1>換你當市長</h1><b>${g.hard ? '進階：' : ''}第 ${g.round} / 3 回合　累積 ${g.total} 分</b></div>
 <p>每回合 10 枚籌碼。事件發生後，校舍、醫院、公車各自湊滿需求就各得 1 分。</p>
 <ol class="moves" aria-label="本回合步驟">${['排預算', '救急', '看結果'].map((n,i) => `<li ${i === (plan ? 0 : finished ? 2 : 1) ? 'aria-current="step"' : ''}>${i+1}　${n}</li>`).join('')}</ol>
 <div id="arena" tabindex="-1"></div>
 ${end ? `<section class="takeaway"><h2>換成真的國家預算呢？</h2><p>遊戲裡，你可以自己分配籌碼。現實中，中央政府的錢由行政院編列，再送立法院審議。如果有立委提議刪掉校舍補強費，學校就拿不到錢了嗎？</p><a href="#school">看模擬提案如何變成決議</a></section>` : ''}
 <div class="turns" aria-label="回合進度">${[1, 2, 3].map((n) => `<span class="${n <= g.round ? 'played' : ''}">第 ${n} 回合<br>${g.scores[n - 1] !== undefined ? g.scores[n - 1] + '/3 分' : '救急需 ' + (n + 1) + ' 枚'}</span>`).join('')}</div>
 <p class="note">每回合重新發 10 枚，餘額不累積。${g.hard ? '進階局最後一回合基本需求增加到 8 枚。' : ''}這是虛構城市的模擬遊戲。現實中由行政院編列中央政府總預算，送立法院審議。</p>
 ${g.history.length ? '<h2>城市日誌</h2>' + g.history.map((x) => '<p>' + x + '</p>').join('') : ''}
 <div class="actions"><button id="reset">${g.hard ? "回普通局" : "重新開局"}</button><a href="#school">試算校舍補強預算（模擬案例）</a></div></article>`
  $('#reset').onclick = () => start()
  const arena = $('#arena')
  if (finished) {
    arena.innerHTML = `<h2>${end ? '三回合守住 ' + g.total + ' / 9 項服務' : '這一回合守住 ' + g.score + ' / 3 項服務'}</h2><p>${g.history.at(-1)}</p>
  <p>${end ? (g.total === 9 ? (g.hard ? '進階局全數達標！你兼顧了建設與應急需求。' : '全數達標！挑戰進階局，最後一回合再多一項需求。') : '試著在第一回合升級，後面兩回合會多出應急款。') : '升級效果會保留到下一回合。'}</p><button class="primary" id="again">${end ? '再玩一局' : '下一回合'}</button> ${end && !g.hard ? '<button id="hard">挑戰進階局</button>' : ''}`
    if (end && !g.hard) $('#hard').onclick = () => start(true)
    $('#again').onclick = () => {
      if (end) start(g.hard)
      else {
        g.round++
        next()
      }
    }
  } else {
    arena.innerHTML = `<h2>${plan ? '要留多少籌碼救急？' : events[g.event][0]}</h2>
  ${plan && g.round === 1 ? '<p class="first-move"><b>第一次玩？</b>先照原分配，往下按「揭曉事件」，再到橘色那一排按兩次 ＋。</p>' : ''}
  <p>${plan ? `這回合，<b>${g.bets.map((i) => areas[i]).join('或')}會多需要 ${g.extra} 枚</b>。基本用量已排好。按 ＋ 投入、按 − 收回。揭曉後只能用手上剩的籌碼救急。` : `為了${events[g.event][1]}，<b>${areas[g.last]}多需要 ${g.extra} 枚</b>。按 ＋ 補滿空格，再看結果。`}</p>
  <div class="wallet"><b id="balance" aria-live="polite"></b><span id="coins" aria-hidden="true"></span></div>
  ${areas
    .map(
      (
        area,
        i,
      ) => `<div class="allocation ${!plan && i === g.last ? 'urgent' : ''}"><div><div class="area"><svg viewBox="0 0 24 24" aria-hidden="true">${areaIcons[i]}</svg><b>${area}</b><small>需 ${g.cost[i]} 枚</small></div><div class="ticks" aria-hidden="true" id="ticks${i}"></div><small id="gap${i}"></small></div>
  <div class="actions"><button aria-label="${area}減少一枚" id="minus${i}"><svg class=action-icon viewBox=0,0,24,24 aria-hidden=true focusable=false><path d=M5,12H19 /></svg></button><output id="num${i}"></output><button aria-label="${area}增加一枚" id="plus${i}"><svg class=action-icon viewBox=0,0,24,24 aria-hidden=true focusable=false><path d=M5,12H19M12,5V19 /></svg></button></div></div>`,
    )
    .join('')}
  ${plan && g.round < 3 ? '<label><b>想試試升級嗎？</b> 花 2 枚升級一項服務，從現在起每回合都自帶 1 格。<select id="up"><option value="-1">先不升級</option>' + areas.map((a, i) => (g.bonus[i] ? '' : '<option value="' + i + '">升級' + a + '</option>')).join('') + '</select></label>' : ''}
  <p id="tip" role="status"></p>
  <div class="decision-line"><b id="forecast" role="status"></b><button class="primary" id="commit">${plan ? '確定分配，揭曉事件' : '結算本回合'}</button></div>`
    function paint() {
      const left = reserve() - (g.up >= 0 ? 2 : 0)
      $('#balance').textContent = '手上還有 ' + left + ' 枚'
      $('#coins').innerHTML = Array.from({length:10}, (_, i) => '<i class="' + (i < left ? 'held' : '') + '"></i>').join('')
      let score = 0
      areas.forEach((a, i) => {
        const n = g.money[i],
          v = n + g.bonus[i] + Number(g.up === i)
        if (v >= g.cost[i]) score++
        $('#num' + i).textContent = n
        $('#ticks' + i).innerHTML = Array.from(
          { length: Math.max(g.cost[i], v) },
          (_, k) => '<i class="' + (k < v ? 'fill' : 'need') + '"></i>',
        ).join('')
        $('#gap' + i).textContent =
          (g.bonus[i] || g.up === i ? '升級 +1，' : '') +
          (v > g.cost[i] ? '多放了 ' + (v - g.cost[i]) + ' 枚' : v === g.cost[i] ? '已達標' : '還差 ' + (g.cost[i] - v) + ' 枚')
        $('#minus' + i).disabled = n <= (plan ? 0 : g.floor[i])
        $('#plus' + i).disabled = left === 0 || (!plan && v >= g.cost[i])
      })
      $('#forecast').textContent = score < 3
        ? '目前 ' + score + ' 項達標。' + (left ? '還可以補足缺口。' : plan ? '可按 − 收回籌碼。' : '籌碼用完了，可以結算。')
        : plan ? (left >= g.extra ? '預留的籌碼足夠救急。' : '救急可能還差 ' + (g.extra - left) + ' 枚。')
        : '三項都達標，可以結算了！'
    }
    if ($('#up')) $('#up').value = g.up
    if ($('#up'))
      $('#up').onchange = (e) => {
        const i = Number(e.target.value)
        if (i >= 0 && reserve() + (g.money[i] > 0 ? 1 : 0) - (g.refund ? 1 : 0) < 2) {
          $('#tip').textContent = '請先收回籌碼，升級需要 2 枚。'
          e.target.value = g.up
          return
        }
        if (g.refund) g.money[g.up]++
        g.refund = i >= 0 && g.money[i] > 0
        if (g.refund) g.money[i]--
        $('#tip').textContent = g.refund ? '升級替代 1 枚原有投入，已自動收回。' : ''
        g.up = i
        paint()
      }
    areas.forEach((a, i) =>
      ['plus', 'minus'].forEach(
        (key, j) =>
          ($('#' + key + i).onclick = () => {
            g.money[i] += j ? -1 : 1
            $('#tip').textContent = ''
            paint()
          }),
      ),
    )
    paint()
    $('#commit').onclick = () => {
      if (plan) {
        g.last = g.bets[Math.floor(Math.random() * 2)]
        g.event = g.last + 3 * Math.floor(Math.random() * 2)
        g.cost[g.last] += g.extra
        g.floor = [...g.money]
        g.phase = 'crisis'
      } else {
        if (g.up >= 0) g.bonus[g.up] = 1
        const fail = areas
          .map((a, i) =>
            g.money[i] + g.bonus[i] >= g.cost[i]
              ? ''
              : i === g.last
                ? events[g.event][2]
                : ['教室維修延期', '門診減少', '公車減班'][i],
          )
          .filter(Boolean)
        g.score = 3 - fail.length
        g.scores.push(g.score)
        g.total += g.score
        g.phase = 'end'
        g.history.push(
          '第 ' +
            g.round +
            ' 回合，' +
            events[g.event][0] +
            '。' +
            (fail.join('，') || '三項服務照常運作') +
            '。' +
            (g.up >= 0 ? areas[g.up] + '已升級。' : ''),
        )
      }
      draw()
    }
  }
  arena.focus({ preventScroll: true })
  if (g.phase === 'plan' && g.round === 1) scrollTo(0, 0)
  else $('.city').scrollIntoView({block:'start'})
}
const sources = {
  rent: 'https://www.nlma.gov.tw/ch/legislation/regsearch/7312',
  old: 'https://www.nlma.gov.tw/ch/legislation/law%26regunu/7243',
  nightshift: 'https://www.nhi.gov.tw/ch/dl-96677-0035b341aac34713abf2b149d1649f6f-1.pdf#page=2',
  rules: 'https://www.nhi.gov.tw/ch/dl-102256-1831a464ffe44ff38be19a61f2bdd9d0-1.pdf#page=97',
  budget: 'https://ppg.ly.gov.tw/ppg/SittingYuanInfo/download/agendarec1/02/pdf/11/05/22LCEWC03_110522.pdf#page=25',
  meeting: 'https://ppg.ly.gov.tw/ppg/sittings/meetingLink?id=11-05-22%3B115/08/14%3B%E9%99%A2%E6%9C%83',
}
function source(k, label) {
  return link(label, sources[k])
}
function fact(label, val) {
  return '<div class="fact"><b>' + label + '</b><div>' + val + '</div></div>'
}
function entry(label, txt, id = '') {
  return `<section class="evidence-item" tabindex="-1" id="${id}"><h3>${label}</h3>${txt}</section>`
}
function school() {
  return `<section><h2>這筆錢怎麼算？</h2>
 <p>以下金額全為虛構，單位為億元。去年法定 10 億含一次性設備費 2 億，今年未拆分設備費，無法比較經常支出。</p>
 <div class="actions" id="phase">${['原編', '併案決議', '部分解凍'].map((x, i) => '<button data-i="' + i + '">' + x + '</button>').join('')}</div>
 <div id="amount" aria-live="polite"></div></section>
 <h2>查提案與決議</h2><p>以下是模擬的 116 年時間線。兩位委員都想刪同一筆錢，看看最後怎麼決定。</p>
 <div class="steps">
 ${entry('10 月 8 日　甲委員提減 2 億', '模擬提案甲第 1 項「校舍補強經費減列 2 億元。」與乙案重疊。<p><a href="#school/decision">查共同決議與附件</a>　<a href="#school/a">定位甲案</a></p>', 'a')}
 ${entry('10 月 9 日　乙委員也提減 2 億', '模擬提案乙第 2 項「同一批校舍補強減列 2 億元。」<p><a href="#school/decision">查共同決議與附件</a>　<a href="#school/b">定位乙案</a></p>', 'b')}
 ${entry('11 月 20 日　甲乙併案，減 1 億、凍 2 億', '模擬院會紀錄第 7 項「甲、乙兩案併案，照協商結論通過。」<p>模擬附件第 3 頁第 2 款「本項<mark>減列 1 億元，另凍結 2 億元</mark>，專案報告經同意後始得動支。」</p>兩案只計一次，無法把結果歸給個人。', 'decision')}
 ${entry('12 月 5 日　同意解凍 0.5 億', '模擬解凍決議第 4 項「同意其中 5,000 萬元先行動支。」仍凍結 1.5 億。未附各校分配表。', 'release')}
 </div><a href="#budget">對照真實院會紀錄，看看解凍有哪些條件</a>`
}
function amount(i) {
  const frozen = [0, 2, 1.5][i],
    sum = i ? 9 : 10
  document.querySelectorAll('#phase button').forEach((b, j) => {
    b.className = i === j ? 'primary' : ''
    b.setAttribute('aria-pressed', i === j)
  })
  $('#amount').innerHTML =
    `<div class="box"><h3>${i ? '審後 9 億，其中凍結 ' + frozen + ' 億' : '原編 10 億，尚未審定'}</h3><div class="meter" aria-hidden="true"><i style="width:${(sum - frozen) * 10}%"></i><i style="width:${frozen * 10}%"></i></div>
 ${i ? '黑色未凍結 ' + (sum - frozen) + ' 億，斜紋凍結 ' + frozen + ' 億，灰色減列 1 億。' : '黑色代表原編金額。'}<p>${['提案未定，還不能推算哪些學校有經費。', '兩案合併只減一次。凍結的 2 億仍在審後預算內。', '2 億減去已解凍的 0.5 億，仍凍結 1.5 億。解凍不增加審後總額，未凍結也不等於已撥款。'][i]}</p></div>`
}
const info = {
  rent: [
    '我還來得及申請租金補貼嗎？',
    '115 年度受理到 2026 年 12 月 31 日下午 5 時。116 年度從 2027 年 1 月 1 日上午 9 時起受理。',
    '開放申請只能告訴我們何時能送件。要知道政府最後編了多少錢，還得另外查預算。',
    '在期限內送件，還要通過資格審查才領得到補貼。',
    '先看你要申請哪一年，再到下方國土署公告核對條件。',
  ],
  nightshift: [
    '薪資單上的夜班津貼，116 年還有嗎？',
    '找薪資單上的「夜班獎勵」或「夜班津貼」，向人事確認是否屬衛福部計畫、哪個月入帳。各院名稱和發薪日可能不同。',
    '衛福部 115 年度夜班獎勵計畫到 2026 年 12 月 31 日。自 114 年起由公務預算支應。',
    '計畫到期，醫院自己的津貼未必會停。光看這份計畫也看不出急診會不會減班。',
    '先核對薪資單和院方通知。116 年是否延續，這裡沒有足夠資料。',
  ],
  school: [
    '校舍補強最後少了多少？',
    '最後少了 1 億。兩位委員各提議刪 2 億，因為是同一批校舍，兩案一起討論，不能直接加成 4 億。',
    '原本要花 10 億，最後通過 9 億。其中 1.5 億還不能動用，但這筆錢仍算在 9 億裡。',
    '未公布學校名單，無法判斷你就讀的學校會不會延期施工。',
    '等剩餘解凍決議與分配表，日期未定。',
  ],
  budget: [
    '交了報告，就能動用預算嗎？',
    '不一定。先查這筆錢被暫時鎖住時，立法院訂了什麼條件。',
    '115 年度總預算有兩種情況。有些交書面報告就能解凍，有些還要等立法院同意。',
    '看到「已送報告」的新聞，還不能確定這筆錢已經可以花。',
    '查個別決議是否要求同意，再查後續紀錄。',
  ],
}
function more(k) {
  if (k === 'school') return school()
  if (k === 'rent')
    return `<h2>我要申請哪一年？</h2>
      <div class="rent-years">${[115,116].map((y,i) => entry(
        `${y + 1911} 年（民國 ${y} 年）`,
        `<div class="rent-range"><div>開放申請<b>1 月 1 日</b>上午 9 時</div><div>截止收件<b>12 月 31 日</b>下午 5 時</div></div>
        ${source(i ? 'rent' : 'old', '國土署 ' + y + ' 年公告')}`, 'r'+y)).join('')}</div>
      <p>看公告第 3 點核對時間，也記得查看申請資格。</p>`
  if (k === 'nightshift')
    return (
      '<h2>你看到的是哪一種？</h2>' +
      entry('醫院自己發的津貼', '先看薪資單項目和院內規定，向人事單位確認財源與適用期間。', 'hospital') +
      entry(
        '政府的夜班獎勵',
        '<p>115 年計畫涵蓋急性、慢性一般病床及特殊病床實際提供臨床照護的輪值夜班護理人員。先查計畫第 2 頁的對象及期間。</p>' +
          source('nightshift', '衛福部 115 年度夜班獎勵計畫') +
          '<p>健保署簡報第 97 頁列出小夜班每班 400 元、大夜班每班 600 元。請向院方核對適用班次及薪資單上的衛福部獎勵項目。</p>' +
          source('rules', '健保署計畫增修重點'),
        'gov',
      ) +
      entry(
        '不知道誰發的',
        '先問院方款項名稱、適用病床、年度與經費來源。光看「夜班津貼」四個字無法判定。',
        'unknown',
      )
    )
  return `<h2>讀一段真實決議</h2><p>115 年 8 月 14 日，第 11 屆第 5 會期第 22 次院會，總預算案通案處理第 5 點。搜尋「經同意後始得動支」。</p><blockquote>「除經決議要求經同意後始得動支者外，其餘均以提出書面報告後解凍處理」</blockquote>
 ${source('budget', '議事錄第 25 頁 PDF')}；${source('meeting', '院會資料頁')}<section><h2>試試看</h2><p>某筆決議明寫「經同意後始得動支」，機關剛交報告，能用了嗎？</p><div class="actions"><button id="yes">能</button><button id="no">還不行</button></div><div role="status" id="answer"></div></section><a href="#school/release">試算部分解凍（教學案例）</a>`
}
function lessonArt(k) {
  const icons = {
    rent: '<path d="M3 11 12 3l9 8M6 10v11h12V10M10 21v-7h4v7"/>',
    school: areaIcons[0], nightshift: areaIcons[1], budget: journey[0][2],
  }
  return `<svg class="lesson-art" viewBox="0 0 32 32" aria-hidden="true"><circle cx="19" cy="16" r="13" fill="var(--orange)"/><g transform="translate(0 4)">${icons[k]}</g></svg>`
}
function detail(k, part) {
  const data = info[k],
    demo = k === 'school',
    date = demo ? '模擬 116 年 12 月 5 日' : '資料整理於 2026 年 12 月 19 日'
  const who = demo && ['a', 'b'].includes(part) ? (part === 'a' ? '甲' : '乙') + '委員個人提案｜' : ''
  main.innerHTML = `<article class="lesson"><a class="back" href="#home"><svg class=action-icon viewBox=0,0,24,24 aria-hidden=true focusable=false><path d=M18,12H6l6,-6M6,12l6,6 /></svg> 回生活議題</a>
 <div class="line"><span class="pill">${topics[k][2]}</span><small>${date}</small></div>
 <div class="lesson-title">${lessonArt(k)}<h1>${who + data[0]}</h1></div>
 <div class="box">${fact('先看答案', data[1])}${fact('跟預算有什麼關係？', data[2])}${fact('對我有什麼影響？', data[3])}${fact('接下來可以做什麼？', data[4])}</div>
 <div class="actions"><button class="primary" data-watch="${topics[k][0]}">關注</button><button id="share">複製摘要與來源</button><a href="#evidence" id="jump">${demo ? '查模擬決議' : '查原文'}</a></div>
 <div role="status" id="message"></div><div id="copy"></div>
 <section id="evidence" tabindex="-1">${more(k)}</section></article>`
  let selectedPart = part
  $('#jump').onclick = (e) => {
    e.preventDefault()
    const d = $(demo ? '#decision' : k === 'nightshift' ? '#gov' : k === 'rent' ? '#r116' : '#evidence')
    if (k !== 'budget') selectedPart = d.id
    d.focus()
    d.scrollIntoView({ block: 'center' })
  }
  $('#share').onclick = async () => {
    const message = $('#message')
    const target = [...main.querySelectorAll('.evidence-item')].find(d => d.id === selectedPart)?.id
    const fragment = demo && who ? k + '/' + part : target ? k + '/' + target : k
    const shareText = [
      topics[k][2] + '｜' + date,
      who + data[0],
      ...data.slice(1),
      ...(demo ? ['去年含一次性設備費，無法直接比較經常支出。'] : k === 'rent' ? [sources.old, sources.rent] : k === 'nightshift' ? [sources.nightshift, sources.rules] : [sources[k]]),
      location.protocol === 'file:'
        ? '請用同一份離線版開啟 #' + fragment
        : location.href.split('#')[0] + '#' + fragment,
    ].join('\n')
    $('#copy').innerHTML = '<label>含來源類別、日期和適用限制<textarea readonly></textarea></label>'
    $('textarea').value = shareText
    $('textarea').select()
    try {
      await navigator.clipboard.writeText(shareText)
      message.textContent = '已複製摘要。'
    } catch {
      message.textContent = '請複製下方文字。'
    }
  }
  if (demo) {
    amount(2)
    document.querySelectorAll('#phase button').forEach((b) => (b.onclick = () => amount(+b.dataset.i)))
  }
  if (k === 'budget') {
    $('#yes').onclick = () =>
      ($('#answer').textContent = '再看「經同意」三個字。送出報告和取得同意是兩件事。')
    $('#no').onclick = () =>
      ($('#answer').textContent = '答對了。這筆還需要取得同意，其他決議可能有不同條件。')
  }
  const target = [...main.querySelectorAll('.evidence-item')].find((d) => d.id === part)
  if (target) {
    target.focus()
    target.scrollIntoView({ block: 'center' })
  }
}
function route() {
  const [name, part] = location.hash.slice(1).split('/')
  const pages = $$('[data-page]')
  const page = pages.find((p) => p.dataset.page === name)
  const k = page || Object.hasOwn(topics, name) || name === 'game' || name === 'case' || name === 'freezes' || name === 'evidence' ? name : 'home'
  const group = { topic: 'home', board: 'agenda', freezes: 'agenda', evidence: 'agenda', party: 'committees', directory: 'committees', act: 'class', case: 'class' }[k] || (Object.hasOwn(topics, k) ? 'home' : k)
  $$('nav a').forEach((a) => {
    a.removeAttribute('aria-current')
    if (a.hash === '#' + group) a.setAttribute('aria-current', 'page')
  })
  if ($('#drawer').open) $('#drawer').close()
  pages.forEach((p) => (p.hidden = p !== page))
  main.replaceChildren()
  main.hidden = !!page
  scrollTo(0, 0)
  if (!page) {
    if (k === 'home') home()
    else if (k === 'freezes') showFreezes()
    else if (k === 'evidence') showWalkEvidence()
    else if (k === 'case') caseLesson(part)
    else if (k === 'game') {
      if (game) draw()
      else start()
    } else detail(k, part)
  }
  showUpdateTime()
  if (k === 'health') loadHealth()
  if (k === 'directory') renderDirectory()
  if (k === 'topic') showTopic(part)
  if (k === 'agenda') showAgenda(part)
  let pageTitle
  if (k === 'class') {
    if (part !== 'tools' || !$('#course').firstChild) showLesson(part)
    if (part) {
      const target = part === 'tools' ? $('.money-lab h2') : $('#course h2')
      const start = part === 'tools' ? $('.money-lab') : $('#courseSteps')
      pageTitle = target.textContent
      target.tabIndex = -1
      target.focus({preventScroll:true})
      start.scrollIntoView({block:'start'})
    }
  }
  if (k === 'committees' && part) {
    const committee = B.committees.find(c => c.slug === part)
    if (committee) {
      rosterReady.then(() => {
        if (location.hash === '#committees/' + part) committeeDrawer(committee)
      })
      pageTitle = committee.name
    }
  }
  if (k === 'board' && part) {
    const bill = B.bills.find(b => b.slug === part)
    if (bill) {
      const card = $(`#boardCols [data-bill="${bill.slug}"]`)
      card?.focus()
      billDrawer(bill)
    }
  }
  if (k === 'party' && ['defense', 'ratings'].includes(part)) {
    const card = document.getElementById(part)
    card.focus()
    card.scrollIntoView({block:'start'})
  }
  renderSubs()
  const heading = (page || main).querySelector('h1')
  document.title = (pageTitle || heading.textContent) + '｜國會進行式'
  const target = document.getElementById(focusId)
  if (k === 'home' && previous === k && target) {
    scrollTo(0, position)
    target.focus({ preventScroll: true })
    previous = ''
  } else if ((!part || k === 'case') && location.hash && k !== 'game') {
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
    if (k === 'case' && heading.getBoundingClientRect().bottom > innerHeight)
      heading.scrollIntoView({block: 'center'})
  }
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a.row')
  if (a) {
    focusId = a.id
    position = scrollY
    previous = 'home'
  }
})
history.scrollRestoration = 'manual'
const rosterReady = init()
window.addEventListener('hashchange', e=>{
  const from = new URL(e.oldURL).hash
  if (/^#agenda\/\d{15}$/.test(location.hash) && (!from || from==='#home' || from==='#health' || from.startsWith('#topic/')))
    history.replaceState({returnToFront:true},'')
  route()
})
route()
