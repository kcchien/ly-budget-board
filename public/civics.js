// 故事與報導分開標示。每題只檢查讀者能否辨識程序，不替政策立場打分。
const lessons = [
  {
    id: 'work', name: '誰管錢？', label: '模擬情境・校舍漏水',
    title: '教室漏水，誰出錢、誰來修？',
    lead: '下雨了，教室又得擺水桶。假設中央政府想補助全國學校修屋頂，這筆錢要經過誰？',
    terms: '立法院 行政院 編列 質詢 立法 法案 法律案 修法 預算 立委',
    cards: [
      ['先列出要花的錢', '行政院', '教育部先估算補助要花多少錢。行政院把各部會明年的收支計畫整理成一份清單，也就是「中央政府總預算案」。'],
      ['問清楚再做決定', '立法院', '行政院把清單送到立法院。113 位立法委員（立委）負責訂法律、審預算，也能要求官員回答問題，叫做「質詢」。例如，漏水最嚴重的學校能先修嗎？'],
      ['把屋頂修好', '地方政府與學校', '學校修屋頂也可以用自己的經費。這次學校申請中央補助，核定後由地方或學校找廠商施工，再檢查有沒有修好。'],
    ],
    note: '同樣談校舍安全，提議修法規定學校多久要檢查一次，是「法律案」。明年中央要編多少錢補助修繕，是「預算案」。',
    question: '補助已經核定了。照這個例子，接下來誰負責找廠商修屋頂？',
    choices: ['審預算的立委', '地方政府或學校'],
    hint: '回頭看「把屋頂修好」這一段。負責審錢的人，也要負責找工人嗎？',
    answer: 1,
    why: '地方或學校找廠商，立委可以追問修得好不好。立委審中央預算也有界線，能同意原來的金額或刪減，不能直接把行政院提的 1 億加到 2 億。',
    source: ['憲法第 59、63、70 條', 'https://www.president.gov.tw/Page/94'],
    example: ['試算兩位立委都提議刪錢的結果', '#school'],
  },
  {
    id: 'calendar', name: '何時開會？', label: '模擬情境・等開會',
    title: '為什麼年底常常在審預算？',
    lead: '學校還在等修屋頂的補助。聽到新聞說「第 11 屆第 6 會期」，這兩個數字怎麼看？',
    terms: '會期 學期 屆 休會 臨時會 延會 議程 排審 預算會期',
    cards: [
      ['立委當多久？', '一屆 4 年', '立委的一個任期叫「一屆」。會期就像學期，一年有兩個，每個會期裡都會開很多次會。'],
      ['年初到初夏', '2 月到 5 月底', '這是每年的第一個會期。立委常在這時討論要訂哪些法律、哪些條文要改，也可以審預算。'],
      ['秋天到年底', '9 月到 12 月底', '第二個會期通常要審明年的中央總預算，所以常聽到「預算會期」。這時也能審法案。'],
    ],
    note: '「第 11 屆第 6 會期」就是第 11 屆立委的第 6 個學期。原本的會期延長叫「延會」。兩個會期之間叫「休會」，這時符合規定還能另開「臨時會」。',
    question: '週三討論修屋頂的補助，散會時還沒審完。下一次的議程還沒公布，你能確定什麼？',
    choices: ['只知道還沒審完，得等議程', '週四有分組會議，一定接著審'],
    answer: 0,
    hint: '有開會和有討論修屋頂，是同一件事嗎？再看看題目有沒有公布下次要談的項目。',
    why: '「排審」就是把這筆預算放進某一天的開會清單。即使週四開會，討論的也可能是別的事。要找下一次排審，得核對日期、委員會和議程上的項目。',
    source: ['憲法第 68、69 條', 'https://www.president.gov.tw/Page/94'],
    example: ['到立法院查實際會議', 'https://ppg.ly.gov.tw/ppg/'],
  },
  {
    id: 'people', name: '誰說了算？', label: '模擬情境・分組審查',
    title: '補助排進議程，就能領錢嗎？',
    lead: '有人想先修最老的校舍，有人想先看漏水有多嚴重。誰排時間討論？誰能做最後決定？',
    terms: '召集委員 召委 程序委員會 常設委員會 黨團 總召 協商 院長 院會 付委 初審 二讀 三讀',
    cards: [
      ['排哪天討論？', '程序委員會、召委', '「議程」是一場會議要談的清單。程序委員會審定全體立委開會的清單。分組開會時，各組的召集委員（召委）安排那一組要談什麼。'],
      ['誰來談分歧？', '黨團、總召', '同黨立委可以依規定組成黨團。總召是黨團的帶頭人。各黨團派代表討論怎麼改，叫「黨團協商」。'],
      ['最後誰拍板？', '院會', '全體立委一起開的會叫院會。立法院長通常主持院會，也能召集協商。最後要由院會決定，院長一個人說了不算。'],
    ],
    note: '立法院有 8 個常設委員會，每組有 2 位召委。教育及文化委員會先審完自己負責的部分，就叫這一組「初審完成」。',
    question: '新聞說「教育及文化委員會初審完成」，能宣布整份總預算通過了嗎？',
    choices: ['可以，負責教育的那一組已經審完了', '還不行，還要看其他組和院會'],
    answer: 1,
    hint: '教育只是總預算的一部分。再想想，誰能替整份預算做最後決定？',
    why: '教育這一組審完，其他組可能還在審。等各組結果整理好，院會二讀時會討論內容、可以修改，三讀再決定整份預算過不過。',
    source: ['立法院議事程序', 'https://www.ly.gov.tw/Pages/List.aspx?nodeid=151'],
    example: ['找教育及文化委員會的召委', '#board/116-general'],
  },
  {
    id: 'news', name: '怎麼讀新聞？', label: '真實報導・2026 年 12 月 4 日',
    title: '新聞寫「擬凍結」，錢已經不能用了嗎？',
    lead: '換你當一次新聞編輯。中央社報導，立委馬文君說，她在原始提案中建議凍結約 458.6 億元國防預算。',
    terms: '提案 決議 新聞 國防 凍結 刪減 保留 協商 三讀',
    cards: [
      ['誰說的？', '立委個人', '這段話是立委在解釋自己的提案。換成黨團代表發言，也要分清楚他是在表達立場，還是在轉述正式決定。'],
      ['事情到哪一步？', '原始提案', '「擬」就是打算這樣做。「凍結」指錢還在預算裡，但要符合條件才能用。提議凍結，還要看後來有沒有通過。'],
      ['怎麼確認結果？', '找同一筆決議', '先對年度、機關、用途，再找院會最後通過的文字。不能拿整個委員會的數字，當成某一位立委的提案結果。'],
    ],
    note: '這裡只練習判讀報導中這一句話。換個政黨、換個金額，核對方法也一樣。',
    question: '只根據上面這段話，哪一個標題有證據支持？',
    choices: ['立委提議凍結約 458.6 億元', '立法院已凍結約 458.6 億元'],
    answer: 0,
    hint: '報導說的是一位立委的建議。再讀一次標題，哪一個把建議寫成了結果？',
    why: `把「提議」換成「已經」，就改變了意思。到中央社原文搜尋「458.6」，留意同段的兩個數字。
      <dl class="news-amounts">
        <div><dt>約 458.6 億元</dt><dd>個人提案・馬文君說她原本建議凍結的金額。</dd></div>
        <div><dt>約 214.5 億元</dt><dd>首輪審查・12 月 4 日報導引述她說的首輪合計。</dd></div>
        <div><dt>約 215.8 億元</dt><dd>委員會初審・${link('12 月 14 日報導', 'https://news.ltn.com.tw/news/politics/breakingnews/5672641')}列出的公開部分合計。</dd></div>
      </dl>後兩筆涵蓋多件提案，不能拿來推算這位立委的提案最後通過多少。`,
    source: ['中央社報導原文', 'https://www.cna.com.tw/news/aipl/202612040124.aspx'],
    example: ['比較各方說法和初審結果', '#party/defense'],
  },
]

// 只在本頁記住練習進度，重新載入就能重玩。
const completedLessons = new Set()
function lessonNav(current) {
  $('#courseSteps').innerHTML = lessons.map(({id, name}, i) =>
    `<a href="#class/${id}" ${current === id ? 'aria-current="step"' : ''}><span>${completedLessons.has(id) ? '<span aria-label="已完成" role="img">✓</span>' : '0' + (i + 1)}</span>${name}</a>`).join('')
  $('#courseProgress').textContent = `已完成 ${completedLessons.size} / ${lessons.length} 課`
}

function nextLesson(lesson) {
  const index = lessons.indexOf(lesson)
  const next = [...lessons.slice(index + 1), ...lessons.slice(0, index)]
    .find(l => !completedLessons.has(l.id))
  const action = $('#course .forward')
  action.href = next ? '#class/' + next.id : '#case/walk'
  action.textContent = next ? '下一課・' + next.name + ' →' : '挑戰真實預算案 →'
}
function showLesson(part) {
  const lesson = lessons.find(l => l.id === part) || lessons[0]
  const {id, label, title, lead, cards, note, question, choices, answer, hint, why, source, example} = lesson
  lessonNav(id)
  $('#course').innerHTML = `
    <div class="course-intro">
      <div><b>${label}</b><h2 tabindex="-1">${title}</h2><p>${lead.replace('馬文君',personButton('馬文君'))}</p></div>
      <svg viewBox="0 0 320 200" aria-hidden="true"><use href="civic-art.svg#${id}"/></svg>
    </div>
    <ol class="course-guide">${cards.map(([plain, term, text]) =>
      `<li><b>${plain}</b><h3>${term}</h3><p>${text}</p></li>`).join('')}</ol>
    ${id === 'calendar' ? `<div class="week"><b>常見的一週</b><ol>${['一','二','三','四','五'].map((day,i) =>
      `<li>週${day}<span>${i === 1 || i === 4 ? '院會' : '委員會'}</span></li>`).join('')}</ol>
      <p>院會是全體開會，委員會是分組開會。實際時間和討論內容要看當週的開會清單，也就是「議程」。</p></div>` : ''}
    <p class="course-note">${note}</p>
    <div class="challenge" role="group" aria-labelledby="courseQuestion">
      <h3 id="courseQuestion">${question}</h3>
      <div class="answers">${choices.map((text,i) =>
        `<button aria-pressed="false"><span>${i === 0 ? 'A' : 'B'}</span>${text}</button>`).join('')}</div>
      <div id="explain" role="status"></div>
    </div>
    <div class="course-foot">
      <div>${example[1].startsWith('#') ? `<a href="${example[1]}">${example[0]} →</a>` : link(...example)}
        <div class="note">${link(...source)}　${link('課程查證', docs + '#civics')}</div>
      </div>
      <a class="forward"></a>
    </div>`
  nextLesson(lesson)
  const buttons = $$('#course .answers button')
  buttons.forEach((button,i) => button.onclick = () => {
    const right = i === answer
    buttons.forEach(b => b.setAttribute('aria-pressed', b === button))
    if (right) {
      completedLessons.add(id)
      lessonNav(id)
      nextLesson(lesson)
    }
    const result = $('#explain')
    result.innerHTML = right
      ? `<b>${completedLessons.size === lessons.length ? '答對了，四堂課都完成了！' : '答對了！'}</b>${why.replace('馬文君',personButton('馬文君'))}`
      : `<b>這次沒答對，再選一次。</b>${hint}`
    if (result.getBoundingClientRect().bottom > innerHeight)
      result.scrollIntoView({block: 'nearest'})
  })
}
