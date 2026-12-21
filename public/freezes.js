// 排序只用決議凍結額（新臺幣元），不混入原編、減列或後續動支金額。
function selectFreezes(cases, agency = '', order = 'desc') {
  return cases.filter(c => !agency || c.agency === agency)
    .sort((a, b) => (order === 'asc' ? 1 : -1) * (a.frozenAmount - b.frozenAmount))
}

function freezeCard(c) {
  const record = c.record || 'https://ppg.ly.gov.tw/ppg/PublicationOfficialGazettes/download/communique1/final/pdf/' + c.minutes + '.pdf#page=' + c.page
  return `<section class="freeze-case" data-case="${esc(c.slug)}">
    <div class="line"><h2>${esc(c.name)}</h2><b>決議凍結 ${esc(c.amount)}</b></div>
    <div class="metadata"><b>${c.year} 年度</b><b>${esc(c.agency)}</b><span>${esc(c.frozenScope)}</span></div>
    <p>${esc(c.use)}</p>
    <dl class="news-amounts">
      <div><dt>為什麼凍結？</dt><dd>${esc(c.issue)}</dd></div>
      <div><dt>決議與解除條件</dt><dd>凍結 ${esc(c.amount)}。${esc(c.condition)}</dd></div>
      <div><dt>已查到的後續</dt><dd>${esc(c.outcome)}</dd></div>
    </dl>
    <p class="note">${c.slug === 'uniform' ? '軍服金額採陸軍報告，案名未列金額，須讀原件核對。' : ''}後續紀錄查到 2026 年 12 月 19 日；未核實個別支出或最終成效。</p>
    <div class="case-links">
      ${link('立法院：決議摘要第 ' + c.issuePage + ' 頁（PDF）', c.pdf + '#page=' + c.issuePage)}
      ${link(c.record?.endsWith('.doc') ? '立法院：後續公報（Word，約 26 MB）' : `立法院：後續紀錄（PDF${c.size ? '，約 ' + c.size + ' MB' : ''}）`, record)}
      ${link('立法院：議案 ' + c.bill, 'https://ppg.ly.gov.tw/ppg/bills/' + c.bill + '/details')}
      <a href="#case/${esc(c.slug)}">換你審這一案</a>
    </div>
  </section>`
}

function showFreezes() {
  const cases = window.budgetCases
  main.innerHTML = `<article>
    <a class="back" href="#home"><svg class=action-icon viewBox=0,0,24,24 aria-hidden=true focusable=false><path d=M18,12H6l6,-6M6,12l6,6 /></svg> 回首頁</a>
    <h1>115 年度凍結案例清單</h1>
    <p class="lead">哪些錢曾被凍結？查金額、理由與解除條件。</p>
    <div class="case-note">
      <b>僅收錄既有 5 個教學案例，不是完整清單，也不是重要性排名。</b>
      <p>全部是 115 年度決議凍結案，不含刪減案或未通過的提案。凍結是有條件才能動用，錢仍在預算裡；刪減才是減少預算。</p>
      <p>排序比較當時決議凍結的金額（新臺幣），不是現在仍凍結的餘額。交報告不等於自動解凍，後續只列原件記載。</p>
      <p>AI 協助選案與摘要，原五案未經獨立人工審稿。${link('選案與核對限制', docs + '#practice')}</p>
    </div>
    <div class="freeze-tools" role="group" aria-label="篩選與排序凍結案例">
      <label>機關<select id="freezeAgency"><option value="">全部機關</option>${[...new Set(cases.map(c => c.agency))].map(a => `<option>${esc(a)}</option>`).join('')}</select></label>
      <label>決議凍結金額<select id="freezeOrder"><option value="desc">金額由大到小</option><option value="asc">金額由小到大</option></select></label>
      <button id="freezeReset" type="button">重設</button>
    </div>
    <p id="freezeCount" role="status"></p>
    <div id="freezeRows"></div>
    <p><a href="#board/115-general">查 115 年度總預算</a>　<a href="#case/walk">試審預算</a></p>
  </article>`
  const agency = $('#freezeAgency'), order = $('#freezeOrder')
  function render() {
    const rows = selectFreezes(cases, agency.value, order.value)
    $('#freezeCount').textContent = `顯示 ${rows.length} / ${cases.length} 案：${agency.value || '全部機關'}：${order.value === 'asc' ? '金額由小到大' : '金額由大到小'}`
    $('#freezeRows').innerHTML = rows.map(freezeCard).join('') || '<p>沒有符合的案例，請重設篩選。</p>'
  }
  agency.onchange = order.onchange = render
  $('#freezeReset').onclick = () => {
    agency.value = ''
    order.value = 'desc'
    render()
  }
  render()
}
