const main = $('#main')
const topics = {
  rent: [
    '租金補貼',
    '115、116 年度何時能申請？',
    '國土署公告',
    '租屋 租金 房租 租補 租房 住宅 補貼 房客',
  ],
  health: [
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
  health: '115 年計畫至 12 月 31 日，116 年是否延續待查。請核對院方薪資通知。',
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
  const q = query.trim().replace(/\s/g, '')
  const keys =
    q.includes('急診') && !q.includes('夜班')
      ? []
      : Object.keys(topics).filter(
          (k) =>
            !q ||
            topics[k][0].includes(q) ||
            topics[k][3].split(' ').some((t) => q.includes(t) || t.includes(q)),
        )
  const matches = []
  if (q) {
    for (const [id, terms] of [
      ['defense', ['國防預算', '國防部', '631', '馬文君', '458', '林楚茵', '215.8']],
      ['ratings', ['公督盟', '優秀立委', '評鑑', '待觀察']],
    ]) {
      const card = document.getElementById(id)
      if (card.textContent.replace(/\s/g, '').includes(q) || terms.some(t => q.includes(t)))
        matches.push(`<a class="row" href="#party/${id}">政黨脈絡・${card.querySelector('h3').textContent} ↗</a>`)
    }
    for (const c of caseList) {
      if ([c.name, c.title, c.tag, c.use, c.issue, c.bill].some(t => t.includes(q)) || q.includes(c.name))
        matches.push(`<a class="row" href="#case/${c.slug}">真實案例・${c.title}</a>`)
    }
    B.bills
      .filter((b) => matchesBill(b, q))
      .forEach((b) => matches.push(`<button data-bill="${b.slug}">預算案・${b.title}</button>`))
    for (const c of B.committees) {
      if (c.name.includes(q) || c.agencies.some((a) => a.includes(q)))
        matches.push(`<button data-committee="${c.slug}">${c.name}</button>`)
      for (const m of MEMBERS[c.slug] || [])
        if (m.name.includes(q) || q.includes(m.name))
          matches.push(
            `<button data-member="${m.name}" data-c="${c.slug}">${m.name}・${c.short}委員會</button>`,
          )
    }
  }
  const count = keys.length + matches.length
  $('#results').innerHTML =
    `<div class="line"><h2>${q ? '找到 ' + count + ' 筆相關內容' : '從生活看預算'}</h2>${q ? '<button id="clear">清除搜尋</button>' : '<a href="#class">名詞解說 ↗</a>'}</div>
 <div class="matches">${matches.join('')}</div>
 ${count ? rows(keys) : '<p>目前找不到相符內容。試試「租補」、「夜班」或立委姓名。</p>'}`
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
          `<p><b>${i === answer ? '答對了！' : '再想一下。'}</b>${why}</p><div class="line"><a href="#${k}">${label}</a><button id="nextQuiz">${index === 2 ? '再玩一次' : '下一題'} →</button></div>`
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
    <a class="back" href="#home">← 回首頁</a>
    <div class="case-tabs" aria-label="切換真實案例">${caseList.map(c =>
      `<a href="#case/${c.slug}" ${c === item ? 'aria-current="page"' : ''}>${c.name}</a>`).join('')}</div>
    <div class="case-heading"><b>真實預算練習　0${index + 1} / 0${caseList.length}</b>　115 年度・${item.tag}</div>
    <h1>${item.title}</h1>
    <p>${item.use}</p>
    <div class="case-note">
      <b>五案都曾凍結。你覺得理由充分嗎？</b>
      <p>這組案例不能代表全部預算。AI 依立法院文件選案、摘要和出題，未經獨立人工審稿。</p>
      <details><summary>怎麼查證？</summary>
        <p>點頁碼看原件。機關報告在決議後才提出，這裡先並列兩方說法，方便你比較。網站不會用 AI 評分，也不會儲存你的選擇。${link('選案與查證方法', docs + '#practice')}</p>
      </details>
    </div>
    <div class="case-voices">
      <div><h2>審查時問了什麼？</h2><p>${item.issue}</p>${link('決議摘要第 ' + item.issuePage + ' 頁', pdf + '#page=' + item.issuePage)}</div>
      <div><h2>機關後來怎麼答？</h2><p>${item.reply}</p>${link('機關報告第 ' + item.replyPage + ' 頁', pdf + '#page=' + item.replyPage)}</div>
    </div>
    <section id="vote"><h2 tabindex="-1">如果是你，這筆錢該怎麼審？</h2>
    <p>不計分、不記名。選完對照凍結的金額和條件，再想想有沒有更好的做法。</p>
    <details><summary>照列、凍結、減列，差在哪？</summary>
      <p>照列是保留原金額。凍結是先保留這筆錢，等符合條件再用。減列是把金額減少。也可以先不下結論。</p>
    </details>
    <div class="vote-options">${choices.map(label => `<button aria-pressed="false">${label}</button>`).join('')}</div>
    <button class="skip">不選，直接看決議 ↓</button></section>
    <section id="decisionResult" hidden>
      <p id="yourChoice"></p><p id="reflection"></p><h2 tabindex="-1">立法院決定凍結 ${item.amount}</h2>
      <p>這筆錢仍在預算裡，符合條件後才能用。${item.condition}</p>
      <h3>後來呢？</h3>
      <p>${item.date}機關發函送出報告。${item.outcome}</p>
      <p class="note">查到 2026 年 12 月 19 日。未核實個別支出或最終成效。</p>
      <div class="case-links">${link('函文與完整報告', pdf)}
      ${link('立法院審議進度', 'https://ppg.ly.gov.tw/ppg/bills/' + item.bill + '/details')}
      ${record ? link(record.endsWith('.doc') ? '委員會處理結果（Word，約 26 MB）' : `委員會處理結果（PDF${item.size ? '，約 ' + item.size + ' MB' : ''}）`, record) : ''}</div>
      <div class="box"><b>換你追問・AI 出題</b><p>${item.follow}</p></div>
      <div class="actions"><button id="revise">回去改選 ↑</button><a href="#case/${next.slug}">下一案・${next.name} →</a></div>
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

function home() {
  main.innerHTML = `<div class="hero">
 <div class="mast"><span>立法院預算案看板</span><i></i><span>公民小教室</span></div>
 <div class="intro"><h1><span>國家的錢</span><br><em>花</em><em>去</em>哪了？</h1>
 <p>從租屋、上學到看病，查查一筆錢怎麼決定。</p>
 <form class="search"><input id="q" aria-label="搜尋生活議題、預算案或立委" type="search" maxlength="200" placeholder="搜議題、預算、立委"><button>搜尋 ↗</button></form>
 <div class="tags">${['租屋', '夜班津貼', '校舍', '總預算'].map((x) => '<button>' + x + '</button>').join('')}</div></div>
 <img src="street.svg" alt="" class="street"></div>
 <a class="case-start" href="#case/walk"><span>換你審預算</span><b>這筆錢，該不該刪？</b><span>試審 5 個凍結案 →</span></a>
 <div class="road"><div><b>116 年度總預算</b><small>${B.asOf} 整理</small></div>
 <ol aria-label="總預算審議流程"><li>提出</li><li aria-current="step">委員會審查中</li><li>彙整協商</li><li>三讀</li><li>公布</li></ol>
 <a href="#board">查看預算案 →</a></div>
 <div class="grid"><div><div id="results" aria-live="polite"></div>
 <details><summary>這些主題怎麼選？</summary>四個教學主題依序帶你查期限、辨識同名給付、核對併案和閱讀決議。生活議題依教學目的選取，沒有按政黨或點閱數排名。搜尋是關鍵字比對，不能判斷新聞真偽。</details></div>
 <div><aside id="quiz"></aside><a class="play" href="#game"><span><b>換你當市長</b><br>10 枚籌碼，3 回合。你會怎麼分？</span><span aria-hidden="true">↗</span></a></div></div>`
  quiz(0)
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
  main.innerHTML = `<article><div class="line"><h1>換你當市長</h1><b>${g.hard ? '進階・' : ''}第 ${g.round} / 3 回合</b></div>
 <p>虛構城市經營遊戲。每回合有 10 枚籌碼，三回合合計最多守住 9 項服務。${g.hard ? '進階局最後一回合的基本需求升為 8 枚。' : ''}</p>
 <div class="turns" aria-label="回合進度">${[1, 2, 3].map((n) => `<span class="${n <= g.round ? 'played' : ''}">第 ${n} 回合　${g.scores[n - 1] !== undefined ? g.scores[n - 1] + '/3 分' : '事件 +' + (n + 1)}</span>`).join('')}</div>
 <div id="arena" tabindex="-1"></div>
 ${end ? `<section class="takeaway"><h2>換成真的國家預算呢？</h2><p>遊戲裡，你可以自己分配籌碼。現實中，中央政府的錢由行政院編列，再送立法院審議。如果有立委提議刪掉校舍補強費，學校就拿不到錢了嗎？</p><a href="#school">看模擬提案如何變成決議 →</a></section>` : ''}
 <details><summary>怎麼玩？</summary><p>先分配三項基本服務。事件額外需求依序為 2、3、4 枚。留下的籌碼可救急，也能花 2 枚替一個部門永久升級，讓它從當下開始每回合多 1 枚效力，下一回合自動少編 1 枚。投入後不能跨部門挪用，剩餘籌碼不累積。每回合達標一項得 1 分。</p><p>這裡簡化了預算程序，市長無法在現實中單獨決定立法院審議的中央預算。</p></details>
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
    arena.innerHTML = `<div class="line"><h2>${plan ? '分配市政經費' : events[g.event][0]}</h2></div>
  <p>${plan ? '預報：' + g.bets.map((i) => areas[i]).join('或') + '將多需要 ' + g.extra + ' 枚。' + (g.round === 1 ? '最後一回合的事件會多需要 4 枚。現在升級可省下未來的經費。' : '保留籌碼可以救急。') : '需要' + events[g.event][1] + '，' + areas[g.event % 3] + '需求已增加 ' + g.extra + ' 枚。按「＋」投入剩餘籌碼，盡量補足缺口。'}</p>
  <div class="game-controls"><b id="balance" aria-live="polite"></b><button class="primary" id="commit">${plan ? '確定分配，揭曉事件' : '結算本回合'}</button></div>
  ${areas
    .map(
      (
        area,
        i,
      ) => `<div class="allocation"><div><div class="area"><svg viewBox="0 0 24 24" aria-hidden="true">${areaIcons[i]}</svg><b>${area}</b>　需要 ${g.cost[i]} 枚</div><div class="ticks" aria-hidden="true" id="ticks${i}"></div><small id="gap${i}"></small></div>
  <div class="actions"><button aria-label="${area}減少一枚" id="minus${i}">−</button><output id="num${i}"></output><button aria-label="${area}增加一枚" id="plus${i}">＋</button></div></div>`,
    )
    .join('')}
  ${plan && g.round < 3 ? '<label>花 2 枚升級，這一局每回合多 1 枚效力<select id="up"><option value="-1">先不升級</option>' + areas.map((a, i) => (g.bonus[i] ? '' : '<option value="' + i + '">升級' + a + '</option>')).join('') + '</select></label>' : ''}
  <p id="tip" role="status"></p>`
    function paint() {
      const left = reserve() - (g.up >= 0 ? 2 : 0)
      $('#balance').textContent = '剩餘 ' + left + ' 枚'
      areas.forEach((a, i) => {
        const n = g.money[i],
          v = n + g.bonus[i] + Number(g.up === i)
        $('#num' + i).textContent = n
        $('#ticks' + i).innerHTML = Array.from(
          { length: Math.max(g.cost[i], v) },
          (_, k) => '<i class="' + (k < v ? 'fill' : 'need') + '"></i>',
        ).join('')
        $('#gap' + i).textContent =
          (g.bonus[i] || g.up === i ? '升級 +1 ・ ' : '') +
          (v >= g.cost[i] ? '已達標' : '還差 ' + (g.cost[i] - v) + ' 枚')
        $('#minus' + i).disabled = n <= (plan ? 0 : g.floor[i])
        $('#plus' + i).disabled = left === 0
      })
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
  window.scrollTo(0, 0)
}
const sources = {
  rent: 'https://www.nlma.gov.tw/ch/legislation/regsearch/7312',
  old: 'https://www.nlma.gov.tw/ch/legislation/law%26regunu/7243',
  health: 'https://www.nhi.gov.tw/ch/dl-96677-0035b341aac34713abf2b149d1649f6f-1.pdf#page=2',
  rules: 'https://www.nhi.gov.tw/ch/dl-102256-1831a464ffe44ff38be19a61f2bdd9d0-1.pdf#page=97',
  budget: 'https://ppg.ly.gov.tw/ppg/SittingYuanInfo/download/agendarec1/02/pdf/11/05/22LCEWC03_110522.pdf#page=25',
  meeting: 'https://ppg.ly.gov.tw/ppg/sittings/meetingLink?id=11-05-22%3B115/08/14%3B%E9%99%A2%E6%9C%83',
}
function source(k, label) {
  return (
    '<a target="_blank" rel="noopener noreferrer" href="' +
    sources[k] +
    '">' +
    label +
    '（另開分頁）</a>'
  )
}
function fact(label, val) {
  return '<div class="fact"><b>' + label + '</b><div>' + val + '</div></div>'
}
function entry(label, txt, id = '') {
  return '<details id="' + id + '"><summary>' + label + '</summary>' + txt + '</details>'
}
function school() {
  return `<section><h2>這筆錢怎麼算？</h2>
 <p>以下金額全為虛構，單位為億元。去年法定 10 億含一次性設備費 2 億，今年未拆分設備費，無法比較經常支出。</p>
 <div class="actions" id="phase">${['原編', '併案決議', '部分解凍'].map((x, i) => '<button data-i="' + i + '">' + x + '</button>').join('')}</div>
 <div id="amount" aria-live="polite"></div></section>
 <h2>查提案與決議</h2><p>模擬年度 116 年。點開看教學文件原句與併案關係。</p>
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
    '租屋補貼何時能申請？',
    '115 年 12 月 31 日下午 5 時截止。116 年 1 月 1 日上午 9 時起受理。',
    '這裡只核對申請公告，未核對整筆預算的審議結果。',
    '申請資格與個人核定結果仍須依當年度公告及審查判定。',
    '115 年底前確認申請年度，下一期從 116 年 1 月 1 日開始。',
  ],
  health: [
    '夜班津貼會停發嗎？',
    '找薪資單上的「夜班獎勵」或「夜班津貼」，向人事確認是否屬衛福部計畫、哪個月入帳。各院名稱和發薪日可能不同。',
    '衛福部 115 年度夜班獎勵計畫到 12 月 31 日。自 114 年起由公務預算支應。',
    '無法據此推論下個月停發、急診減班或院方調整排班。',
    '先核對薪資單和院方通知。116 年是否延續，這裡沒有足夠資料。',
  ],
  school: [
    '校舍補強最後少了多少？',
    '甲、乙各提減 2 億，合併審議，不能相加或歸給個人。',
    '原編 10 億，決議減列 1 億。審後 9 億當中仍凍結 1.5 億。',
    '未公布學校名單，無法判斷你就讀的學校會不會延期施工。',
    '等剩餘解凍決議與分配表，日期未定。',
  ],
  budget: [
    '交了報告，就能動用預算嗎？',
    '115 年度中央政府總預算院會紀錄',
    '這次決議區分兩種情況，部分經費還要等同意。',
    '單憑送出報告，無法判斷特定計畫的錢已經能用。',
    '查個別決議是否要求同意，再查後續紀錄。',
  ],
}
function more(k) {
  if (k === 'school') return school()
  if (k === 'rent')
    return (
      '<h2>選擇申請年度</h2>' +
      ['115', '116']
        .map((y, i) =>
          entry(
            y + ' 年（' + (2026 + i) + '）受理期間',
            '<p>1 月 1 日上午 9 時起，至 12 月 31 日下午 5 時止。查閱公告第三點及申請條件。</p>' +
              source(i ? 'rent' : 'old', '國土署 ' + y + ' 年租金補貼公告'),
            'r' + y,
          ),
        )
        .join('')
    )
  if (k === 'health')
    return (
      '<h2>你看到的是哪一種？</h2>' +
      entry('醫院自己發的津貼', '先看薪資單項目和院內規定，向人事單位確認財源與適用期間。', 'hospital') +
      entry(
        '政府的夜班獎勵',
        '<p>115 年計畫涵蓋急性、慢性一般病床及特殊病床實際提供臨床照護的輪值夜班護理人員。先查計畫第 2 頁的對象及期間。</p>' +
          source('health', '衛福部 115 年度夜班獎勵計畫') +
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
 ${source('budget', '議事錄第 25 頁 PDF')} · ${source('meeting', '院會資料頁')}<section><h2>試試看</h2><p>某筆決議明寫「經同意後始得動支」，機關剛交報告，能用了嗎？</p><div class="actions"><button id="yes">能</button><button id="no">還不行</button></div><div role="status" id="answer"></div></section><a href="#school/release">試算部分解凍（教學案例）</a>`
}
function detail(k, part) {
  const data = info[k],
    demo = k === 'school',
    date = demo ? '模擬 116 年 12 月 5 日' : '資料整理於 2026 年 12 月 19 日'
  const who = demo && ['a', 'b'].includes(part) ? (part === 'a' ? '甲' : '乙') + '委員個人提案｜' : ''
  main.innerHTML = `<article><a class="back" href="#home">回生活議題</a>
 <div class="line"><span class="pill">${topics[k][2]}</span><small>${date}</small></div>
 <h1 style="margin-top:16px">${who + data[0]}</h1>
 <div class="box">${fact(demo ? '個人提案' : '先看重點', data[1])}${fact('預算與決議', data[2])}${fact('生活影響', data[3])}${fact('接下來', data[4])}</div>
 <div class="actions"><button class="primary" data-watch="${topics[k][0]}">關注</button><button id="share">分享與複製</button><a href="#evidence" id="jump">${demo ? '查模擬決議' : '查原文'}</a></div>
 <div role="status" id="message"></div><div id="copy"></div>
 <section id="evidence" tabindex="-1">${more(k)}</section></article>`
  $('#jump').onclick = (e) => {
    e.preventDefault()
    const d = $(demo ? '#decision' : k === 'health' ? '#gov' : k === 'rent' ? '#r116' : '#evidence')
    if (k === 'rent') $('#r115').open = true
    if (k !== 'budget') d.open = true
    const el = d.querySelector('summary') || d
    el.focus()
    el.scrollIntoView({ block: 'center' })
  }
  $('#share').onclick = async () => {
    const message = $('#message')
    const target = main.querySelector('details[open]')?.id
    const fragment = demo && who ? k + '/' + part : target ? k + '/' + target : k
    const shareText = [
      topics[k][2] + '｜' + date,
      who + data[0],
      ...data.slice(1),
      ...(demo ? ['去年含一次性設備費，無法直接比較經常支出。'] : k === 'rent' ? [sources.old, sources.rent] : k === 'health' ? [sources.health, sources.rules] : [sources[k]]),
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
  const target = [...main.querySelectorAll('details')].find((d) => d.id === part)
  if (target) {
    target.open = true
    target.querySelector('summary').focus()
    target.scrollIntoView({ block: 'center' })
  }
}
function route() {
  const [name, part] = location.hash.slice(1).split('/')
  const pages = $$('[data-page]')
  const page = pages.find((p) => p.dataset.page === name)
  const k = page || Object.hasOwn(topics, name) || name === 'game' || name === 'case' ? name : 'home'
  const group = { party: 'committees', act: 'class', case: 'class' }[k] || (Object.hasOwn(topics, k) ? 'home' : k)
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
    else if (k === 'case') caseLesson(part)
    else if (k === 'game') {
      if (game) draw()
      else start()
    } else detail(k, part)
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
  document.title = heading.textContent + '｜預算進行式'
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
window.addEventListener('hashchange', route)
route()
init()
