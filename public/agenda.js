// 分欄只描述最新狀態。每一案可以走不同程序，欄位不是百分比。
const lanes = [
  ['排案與程序', 'notice', '先看何時進議程'],
  ['審查與協商', 'talk', '看誰在處理細節'],
  ['審查或議決結果', 'vote', '審完不一定通過'],
  ['查照與其他', 'book', '含函復、撤回等'],
]
function procedure(status) {
  if (/三讀|照案通過|視同審議通過|維持原決議/.test(status)) return [2, '核對院會決議與後續文件']
  if (status.includes('審查完畢')) return [2, '查審查報告與院會紀錄，審完不代表三讀']
  if (/撤回|撤案/.test(status)) return [3, '這個版本已撤回，可查是否另有提案']
  if (/查照/.test(status)) return [3, '送來讓立委查閱，可查有沒有另交審查']
  if (/函復/.test(status)) return [3, '查立法院回覆的內容']
  if (/退回|緩列/.test(status)) return [0, '查程序委員會是否重新排案']
  if (/排入|復議|覆議/.test(status)) return [0, '查院會議事錄，排案不代表已表決']
  if (status.includes('協商')) return [1, '查黨團協商結論與院會議事錄']
  if (status.includes('二讀')) return [1, '查院會討論和表決紀錄']
  if (/審查|交付處理|總預算流程/.test(status)) return [1, '查委員會排審日期與審查報告']
  return [3, '查原始議案的處理紀錄']
}
function diffDays(later, earlier) {
  return (Date.parse(later) - Date.parse(earlier)) / 86400000
}
function budgetTiming(bill, checked) {
  if (!bill) return null
  const vote = bill.dates.find(([, event]) => event.startsWith('三讀'))?.[0]
  const days = diffDays(vote || checked, bill.deadline)
  return {days, vote, deadline:bill.deadline, checked, label: vote
    ? days === 0 ? '期限當天三讀' : (days > 0 ? '晚 ' : '提前 ') + Math.abs(days) + ' 天三讀'
    : days > 0 ? '已逾期 ' + days + ' 天' : days === 0 ? '今天到期' : '距期限 ' + -days + ' 天'}
}
// 僅統一自由文字搜尋的比對字串，輸入與官方原文仍保留原字。
function issueSearchText(text) {
  return text.toLowerCase().replace(/臺/g, '台').replace(/[‧·]/g, '')
}
// 一般人查簡稱，議案原文多半寫全名。左邊是簡稱，右邊照議案原文的用字，對到多個全名時用空格分開。
const fullNames = {
  // 機關
  衛福部:'衛生福利部', 健保署:'中央健康保險署', 疾管署:'疾病管制署', 食藥署:'食品藥物管理署', 國健署:'國民健康署', 社家署:'社會及家庭署',
  勞保局:'勞工保險局', 勞發署:'勞動力發展署', 職安署:'職業安全衛生署', 國產署:'國有財產署', 數發部:'數位發展部', 數位部:'數位發展部',
  陸委會:'大陸委員會', 原民會:'原住民族委員會', 客委會:'客家委員會', 僑委會:'僑務委員會', 海委會:'海洋委員會', 核安會:'核能安全委員會',
  金管會:'金融監督管理委員會', 中選會:'中央選舉委員會', 國科會:'國家科學及技術委員會', 國發會:'國家發展委員會', 公平會:'公平交易委員會',
  工程會:'公共工程委員會', 運安會:'國家運輸安全調查委員會', 退輔會:'國軍退除役官兵輔導委員會', 黨產會:'不當黨產處理委員會',
  NCC:'國家通訊傳播委員會', 通傳會:'國家通訊傳播委員會', 人事總處:'人事行政總處', 央行:'中央銀行', 國安局:'國家安全局', 國安會:'國家安全會議',
  中研院:'中央研究院', 中科院:'國家中山科學研究院', 國衛院:'國家衛生研究院', 工研院:'工業技術研究院', 國訓中心:'國家運動訓練中心',
  台鐵:'臺灣鐵路', 高鐵:'高速鐵路',
  // 改制的機關，現在的名稱和舊名一起查
  農委會:'農業部 農業委員會', 環保署:'環境部 環境保護署',
  // 選舉、財政與政府
  選罷法:'公職人員選舉罷免法 總統副總統選舉罷免法', 公投:'公民投票', 財劃法:'財政收支劃分法', 國安法:'國家安全法', 兩岸條例:'臺灣地區與大陸地區人民關係條例',
  兩岸人民關係條例:'臺灣地區與大陸地區人民關係條例', 全動法:'全民防衛動員準備法', 退撫法:'公務人員退休資遣撫卹法', 國賠:'國家賠償', 促參法:'促進民間參與公共建設法',
  個資:'個人資料', 個資法:'個人資料保護法', 資安:'資通安全', 資安法:'資通安全管理法', 衛廣法:'衛星廣播電視法', 災防法:'災害防救法', 國土法:'國土計畫法',
  // 治安與司法
  詐騙:'詐欺', 打詐:'詐欺犯罪危害防制', 洗防法:'洗錢防制法', 社維法:'社會秩序維護法', 道交條例:'道路交通管理處罰條例', 跟騷法:'跟蹤騷擾防制法',
  家暴:'家庭暴力', 家暴法:'家庭暴力防治法', 犯保法:'犯罪被害人權益保障法', 少事法:'少年事件處理法',
  刑訴:'刑事訴訟', 民訴:'民事訴訟', 行訴:'行政訴訟', 憲訴:'憲法訴訟',
  // 保險、照顧與平權
  健保:'全民健康保險', 全民健保:'全民健康保險', 勞保:'勞工保險', 勞退:'勞工退休金', 就保:'就業保險', 國保:'國民年金', 農保:'農民健康保險', 農退:'農民退休儲金',
  公保:'公教人員保險', 軍保:'軍人保險', 長照:'長期照顧', 長照法:'長期照顧服務法', 老福法:'老人福利法', 社救法:'社會救助法', 癌防法:'癌症防治法',
  身障:'身心障礙', 身權法:'身心障礙者權益保障法', 兒少:'兒童及少年', 兒少法:'兒童及少年福利與權益保障法', 兒少權法:'兒童及少年福利與權益保障法',
  性平:'性別平等', 性平法:'性別平等工作法 性別平等教育法 性騷擾防治法', 性工法:'性別平等工作法', 性騷法:'性騷擾防治法', 原基法:'原住民族基本法',
  // 勞動、教育與文化
  勞基法:'勞動基準法', 職安法:'職業安全衛生法', 就服法:'就業服務法', 災保法:'勞工職業災害保險及保護法', 職災保險:'勞工職業災害保險',
  幼教法:'幼兒教育及照顧法', 幼照法:'幼兒教育及照顧法', 特教:'特殊教育', 高教:'高等教育', 技職:'技術及職業教育', 私校法:'私立學校法',
  國體法:'國民體育法', 文資法:'文化資產保存法', 文創法:'文化創意產業發展法',
  // 居住、產業與環境
  都更:'都市更新', 危老:'都市危險及老舊建築物', 危老條例:'都市危險及老舊建築物加速重建條例', 社宅:'社會住宅', 租補:'租金補貼', 租賃專法:'租賃住宅市場發展及管理條例',
  產創:'產業創新', 證交:'證券交易', 農發條例:'農業發展條例', 食安:'食品安全', 食安法:'食品安全衛生管理法', 動保:'動物保護', 野保法:'野生動物保育法',
  環評:'環境影響評估', 空污:'空氣污染', 空污法:'空氣污染防制法', 水污法:'水污染防治法', 廢清法:'廢棄物清理法', 氣候法:'氣候變遷因應法',
  再生能源條例:'再生能源發展條例', 核管法:'核子反應器設施管制法',
}
const shortNames = Object.keys(fullNames).sort((a,b) => b.length - a.length)
// 每個詞可以換成全名再查，查原詞的結果照樣保留。只認詞首的簡稱並先比長的：
// 「健保署」不當成「健保」，「中央行政機關」也不會當成「央行」。
function searchTerms(text) {
  const notes = new Set()
  const terms = issueSearchText(text).trim().split(/\s+/).map(term => {
    const short = shortNames.find(name => term.startsWith(issueSearchText(name)))
    if (!short) return [term]
    const names = fullNames[short].split(' ')
    notes.add('「' + short + '」也查「' + names.join('」「') + '」')
    return [term, ...names.map(name => issueSearchText(name) + term.slice(short.length))]
  })
  return {terms, note:[...notes].join('，')}
}
function prepareIssues(data, board, review) {
  const asOf = new Date(data.at).toLocaleDateString('sv-SE', {timeZone:'Asia/Taipei'})
  const budgets = new Map(board.bills.filter(b => b.slug.endsWith('-general') && b.deadline).map(b => [b.billNo,b]))
  const ages = new Map()
  for (const a of data.rows) {
    const verified=review?.(a,asOf)
    if (verified) {
      a.review=verified
      a.listing={date:a.date,status:a.status}
      a.date=verified.decision.date
      a.status=verified.result
    }
    const [lane, next] = procedure(a.status)
    a.lane = verified ? (a.status.includes('協商') ? 1 : 2) : lane
    a.timing = budgetTiming(budgets.get(a.id), board.asOf)
    a.next = a.timing?.vote ? '公務部分已三讀，查公布及執行情形。同案號其他預算須分開核對。' : verified?.next || next
    a.late = a.status.includes('逾審查期限') || a.timing?.days > 0
    a.future = !!a.date && a.date > asOf
    a.age = a.date && !a.future && a.lane < 2 && !a.timing ? diffDays(asOf, a.date) : null
    a.group = a.type + '/' + a.status
    if (a.age !== null) {
      if (!ages.has(a.group)) ages.set(a.group, [])
      ages.get(a.group).push(a.age)
    }
    a.search = issueSearchText([a.title,a.id,a.type,a.org,...a.proposers,...a.units,a.latest,a.room,a.status,verified?.label,...(verified?.tags || []),a.listing?.status,
      a.type === '法律案' ? '法案' : '',a.type.includes('算') ? '預算' : '',...reviewContacts(a,board.committees).flatMap(c => c.conveners.map(([name])=>name))].join(' ').replace(/\s/g,''))
  }
  const medians = new Map()
  for (const [key, values] of ages) {
    values.sort((a,b) => a-b)
    const size = values.length
    if (size > 1) medians.set(key, {size, days:(values[Math.floor((size-1)/2)] + values[Math.floor(size/2)])/2})
  }
  return {asOf, at:data.at, rows:data.rows, medians}
}
const signals = [
  ['全部案號','building',() => true,'點卡片查分工、會議與原文。'],
  ['有預排日期','notice',a => a.future,'資料列出未來日期，實際是否開會、作了什麼決定，要看會後紀錄。'],
  ['距紀錄滿 90 天','talk',a => a.age >= 90,'只列排案或審查中的案號。90 天是方便追查的篩選條件，並非法定期限。'],
  ['有逾期紀錄','scale',a => a.late,'含已結束的審查。依來源的「逾審查期限」或已核對的總預算期限，不推定誰造成延誤。'],
]
let issueTopic, agenda, agendaLoading, issueOrigin, signal = 0, issueLimit = 4
// 手動換詞只屬於議案看板，不放進首頁共用的簡稱擴查。
let careSearchOrigin = null
const careSearchTerms = ['外籍看護','外籍家庭看護工']
function isCareSearch(query) {
  return ['看護移工','看護 移工'].includes(query)
}
function renderCareSearch() {
  const query = $('#findIssue').value
  if (careSearchOrigin && query !== careSearchOrigin.term) careSearchOrigin = null
  $('#careSearch').hidden = !isCareSearch(query)
  $('#careSearchBack').hidden = !careSearchOrigin
  $('#careSearchBack span').textContent = careSearchOrigin ? '「' + careSearchOrigin.query + '」' : ''
}
function changeCareSearch(term) {
  if (term) {
    if (!isCareSearch($('#findIssue').value) || !careSearchTerms.includes(term)) return
    const query = $('#findIssue').value
    // 只同步原本就是這個查詢的搜尋連結，不把手動輸入或篩選寫入網址。
    const hash = location.hash.startsWith('#agenda/search?') &&
      new URLSearchParams(location.hash.slice(15)).get('q') === query ? location.hash : null
    careSearchOrigin = {query, term, limit:issueLimit, hash}
    if (hash) history.replaceState(null,'','#agenda/search?'+new URLSearchParams({q:term}))
    $('#findIssue').value = term
    issueLimit = 4
    renderIssues()
    $('#careSearchBack').focus()
  } else if (careSearchOrigin) {
    const {query, term:previous, limit, hash} = careSearchOrigin
    if (hash && location.hash === '#agenda/search?'+new URLSearchParams({q:previous}))
      history.replaceState(null,'',hash)
    $('#findIssue').value = query
    issueLimit = limit
    careSearchOrigin = null
    renderIssues()
    $(`[data-care-search="${previous}"]`).focus()
  }
}
function issueTime(a) {
  if (a.review) return '院會決議 '+a.date
  if (a.timing) return '公務預算：' + a.timing.label + '（' + (a.timing.vote || a.timing.checked) + '）'
  if (a.late) return '曾逾審查期限：審查已結束'
  if (!a.date) return '日期待查'
  if (a.future) return '預排 ' + a.date
  if (a.age !== null) return '距上次紀錄 ' + a.age + ' 天'
  return '紀錄 ' + a.date
}
function decidingBody(a) {
  if (a.review) return '立法院院會'
  if (['法律案','條約案','同意權案','覆議案'].includes(a.type) || a.timing || a.status.includes('三讀'))
    return '立法院院會'
  if (a.type === '修憲案') return '立法院提出，交由公民複決'
  if (/查照|函復/.test(a.status)) return '查照或函復，須另查是否有議決'
  return '依個案程序查核，未確認'
}
function reviewUnit(a) {
  if (a.timing) return '各委員會分審，財政委員會彙整'
  if (a.units.length) return a.units.join('、')
  if (a.latest?.endsWith('委員會')) return a.latest
  return ''
}
function issueTypeName(t) {
  return ({'預(決) 算決議案、定期報告':'預決算決議與報告','行政命令(層級)':'行政命令','--':'類別未列'})[t] || t
}
function issueOrg(a) {
  return memberText(a.org,true)
}
// 只對上同會期且議程點名的委員會，不以提案人的所屬委員會代替。
function reviewContacts(a, committees) {
  if (a.session !== 6 || a.status !== '交付審查') return []
  const names = a.units.flatMap(unit => unit.replace(/[兩二三四五六七八]?委員會$/, '').split('、'))
  return committees.filter(c => names.includes(c.name.replace(/委員會$/, '')))
}
function contactList(a) {
  const teams = reviewContacts(a, B.committees)
  if (!teams.length) return ''
  return `<div class="issue-contacts"><b>誰排審？第 6 會期召委</b>
    ${teams.map(c => `<div>${esc(c.name)}<div class="flow-items">${c.conveners.map(([name])=>flowPerson(name)).join('')}</div></div>`).join('')}
    <p class="note">召委輪流主持、安排議程。名單不能證明當天由誰主持，也不能用來判斷誰造成延誤。</p></div>`
}
function workRole(a) {
  if (a.status.includes('協商')) return ['協商','各黨團代表']
  if (a.review) return ['院會','全體立委']
  if (/退回程序|程序緩列/.test(a.status)) return ['排案','程序委員會']
  if (a.lane === 0 || /二讀|三讀|照案通過|維持原決議/.test(a.status)) return ['院會','全體立委']
  const unit = reviewUnit(a)
  if (unit) return [a.status==='交付審查' ? '交審' : '分工',unit]
  return ['流程',a.latest || '單位待查']
}
function issueCard(a) {
  const [role, unit] = workRole(a)
  const median = agenda.medians.get(a.group)
  const compare = median && a.age !== null ? '同類同進度案件，距上次紀錄的中位數為 ' + median.days + ' 天' : ''
  const mismatch = statusCheck(a)
  return `<article class="issue" data-issue="${a.id}" tabindex="-1">
    <button class="issue-kind" aria-label="查看議案 ${esc(a.review?.label || a.title.slice(0,50))}">${esc(issueTypeName(a.type))}</button>
    <b class="issue-title">${memberText(a.review?.label || a.title)}</b>
    <span class="issue-status">${mismatch ? '來源不同，待核對' : esc(a.status)}</span>
    <span class="issue-role"><small>提出</small><span>${issueOrg(a)}</span></span>
    <span class="issue-role"><small>${role}</small><span>${esc(unit)}</span></span>
    ${decidingBody(a)==='立法院院會' && role!=='院會' ? '<span class="issue-role"><small>拍板</small>立法院院會</span>' : ''}
    ${reviewContacts(a,B.committees).map(c => `<span class="issue-leads"><small>${c.short}召委</small> ${c.conveners.map(([name,p])=>personButton(name,p)).join(' ')}</span>`).join('')}
    <span class="issue-clock ${a.late ? 'late' : a.future ? 'planned' : ''}">${issueTime(a)}
      ${(a.room || a.age !== null) ? `<small>${[a.age !== null || a.timing || a.late ? a.date : '',a.room].filter(Boolean).map(value=>'<span>'+esc(value)+'</span>').join('')}</small>` : ''}
      ${compare ? `<small>${compare}</small>` : ''}</span>
    <span class="issue-step">${mismatch?'點開比對兩邊進度，查院會議事錄':a.next}</span>
  </article>`
}
function renderIssues() {
  renderCareSearch()
  const {terms, note} = searchTerms($('#findIssue').value)
  const type = $('#issueType').value
  const session = $('#issueSession').value
  const stage = $('#issueStage').value
  const order = $('#issueOrder').value
  $('#topicFilter').innerHTML = issueTopic ? `<p><a href="#topic/${issueTopic.id}"><svg class=action-icon viewBox=0,0,24,24 aria-hidden=true focusable=false><path d=M18,12H6l6,-6M6,12l6,6 /></svg> ${esc(issueTopic.label)}</a>，只看相關案號　<a href="#agenda">顯示全部議題</a></p>` : ''
  const matches = agenda.rows.filter(a => (!issueTopic || (issueTopic.ids ? issueTopic.ids.includes(a.id) : ['法律案','中央政府總預算案','條約案'].includes(a.type) && issueTopic.terms.some(term=>a.title.includes(term)))) &&
    (!type || a.type === type) &&
    (!session || String(a.session) === session) && (!stage || String(a.lane) === stage) &&
    terms.every(words => words.some(word => a.search.includes(word))))
  signals.forEach(([, , test], i) => {
    const btn = $('#signals').children[i]
    btn.setAttribute('aria-pressed', i === signal)
    btn.querySelector('b').textContent = matches.filter(test).length.toLocaleString()
  })
  const shown = matches.filter(signals[signal][2])
  const key = order === 'new' ? 'start' : 'date'
  const rank = a => !a[key] ? 2 : a[key] > agenda.asOf ? 1 : 0
  shown.sort((a,b) => {
    if (order === 'old') return (b.age ?? -1) - (a.age ?? -1)
    const d = rank(a) - rank(b)
    return d || (a[key] === b[key] ? 0 : (a[key] > b[key] ? -1 : 1) * (rank(a) === 1 ? -1 : 1))
  })
  $('#issueCount').textContent = '符合 ' + shown.length.toLocaleString() + ' 個案號'
  $('#searchNote').textContent = note
  $('#timeHelp').textContent = signals[signal][3] + ' 天數長不一定是延誤。'
  const columns = lanes.map(([title,icon,hint],i) => {
    const items = shown.filter(a => a.lane === i)
    if (!items.length) return ''
    return `<div class="lane"><div class="lane-heading">${stamp(icon)}<div><h2>${title}</h2><small>${hint}</small></div><b>${items.length.toLocaleString()}</b></div>
      ${items.slice(0,issueLimit).map(issueCard).join('')}
      ${items.length > issueLimit ? `<button data-more="${i}">再看 ${Math.min(8,items.length-issueLimit)} 筆</button>` : ''}</div>`
  })
  $('#lanes').innerHTML = columns.join('') || '<p>這組條件找不到議案。請重設篩選或換個關鍵字。</p>'
}
function resetIssues() {
  careSearchOrigin = null
  issueTopic = null
  for (const id of ['findIssue','issueType','issueSession','issueStage']) $('#'+id).value = ''
  $('#issueOrder').value = 'recent'
  signal = 0
  issueLimit = 4
}
function initIssues(data, warning, backup=false, review) {
  agenda = prepareIssues(data,B,review)
  agenda.stale=!!warning
  agenda.backup=backup
  showUpdateTime()
  $('#agendaInfo').innerHTML = `${warning}第 11 屆：LYAPI 收錄 ${data.rows.length.toLocaleString()} 個案號：${localStamp(agenda.at,true)} 擷取　${link('進度怎麼算',docs+'#agenda')}`
  const types = [...new Set(data.rows.map(a => a.type))].sort()
  $('#issueType').innerHTML = '<option value="">所有類別</option>' + types.map(t => `<option value="${esc(t)}">${esc(issueTypeName(t))}</option>`).join('')
  const sessions = [...new Set(data.rows.map(a => a.session))].sort((a,b)=>b-a)
  $('#issueSession').innerHTML = '<option value="">全部會期</option>' + sessions.map(s => `<option value="${s}">${s ? '第 '+s+' 會期' : '未列會期'}</option>`).join('')
  $('#signals').innerHTML = signals.map(([title,icon]) => `<button>${stamp(icon)}<span>${title}<b></b></span></button>`).join('')
  $('#issueStage').innerHTML = '<option value="">全部進度</option>' + lanes.map(([title],i) => `<option value="${i}">${title}</option>`).join('')
  $('#signals').onclick = e => {
    const btn = e.target.closest('button')
    if (!btn) return
    signal = [...$('#signals').children].indexOf(btn)
    issueLimit = 4
    renderIssues()
  }
  $('#issueReset').onclick = () => { history.replaceState(null,'','#agenda'); resetIssues(); renderIssues() }
  const filter = () => {issueLimit = 4; renderIssues()}
  $('#findIssue').oninput = filter
  $('#careSearch .actions').innerHTML = careSearchTerms.map(term =>
    `<button type="button" data-care-search="${esc(term)}"><svg class="action-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></svg> ${esc(term)}</button>`).join('')
  $('#careSearch').onclick = e => {
    const button = e.target.closest('[data-care-search]')
    if (button) changeCareSearch(button.dataset.careSearch)
  }
  $('#careSearchBack').onclick = () => changeCareSearch()
  for (const select of $$('#desk select')) select.onchange = filter
  $('#lanes').onclick = e => {
    if (e.target.closest('[data-member]')) return
    const id = e.target.closest('[data-issue]')?.dataset.issue
    if (id) {
      issueOrigin = {id, top:scrollY, hash:location.hash}
      history.replaceState(null,'','#agenda/'+id)
      issueDrawer(id)
    }
    const more = e.target.closest('[data-more]')
    if (more) {
      const first = more.parentElement.querySelectorAll('.issue')[issueLimit-1].dataset.issue
      issueLimit += 8
      renderIssues()
      $(`[data-issue="${first}"]`).nextElementSibling.focus()
    }
  }
  $('#desk').hidden = false
}
async function loadAgenda() {
  const decisions=import('./decisions.js').catch(()=>null)
  for (const url of ['/api/agenda','agenda.json']) {
    try {
      const r = await fetch(url,{signal:AbortSignal.timeout(20000)})
      if (!r.ok || !r.headers.get('content-type')?.includes('json')) continue
      const data = await r.json()
      if (!data.rows?.length) continue
      const review=(await decisions)?.reviewedDecision
      initIssues(data, !review ? '公報核對資料載入失敗，僅顯示議案欄位。' : url === 'agenda.json' || r.headers.get('X-Agenda-Stale') || Date.now()-Date.parse(data.at)>86400000
        ? '更新未確認，顯示上次資料。' : '', url==='agenda.json',review)
      return
    } catch {}
  }
  $('#agendaInfo').innerHTML = '議案清單載入失敗。<button id="retryIssues">重試</button>'
  $('#retryIssues').onclick = () => {agendaLoading=null; showAgenda(location.hash.split('/')[1])}
}
async function showAgenda(part) {
  const byTopic = part?.startsWith('topic?')
  await Promise.all([rosterReady, statusReady, agendaLoading ||= loadAgenda(), byTopic && getBrief()])
  if (!agenda || location.hash.split('/')[0] !== '#agenda' || part !== location.hash.split('/')[1]) return
  if (!/^\d{15}$/.test(part)) issueOrigin = null
  if (byTopic || ['planned','old','late'].includes(part) || (!part && (issueTopic || signal))) {
    resetIssues()
    if (byTopic) {
      const id=new URLSearchParams(part.slice(6)).get('id')
      issueTopic = brief?.focus?.events.find(t=>t.id===id) || brief?.topics.find(t=>t.id===id)
      if (!issueTopic) $('#notice').textContent = '議題載入失敗，以下顯示全部議案。'
    } else signal = ['planned','old','late'].indexOf(part)+1
  }
  if (part?.startsWith('search?')) {
    resetIssues()
    $('#findIssue').value = new URLSearchParams(part.slice(7)).get('q') || ''
  }
  renderIssues()
  if (/^\d{15}$/.test(part)) issueDrawer(part)
}
function timingNote(a) {
  if (a.review) return '議案資料列「'+esc(a.listing.status)+'」。同次院會可有多個日期，議程日期不代表另一次表決。'
  if (a.timing) {
    const t = a.timing
    return `只比公務預算。法定議決期限 ${t.deadline}，${t.vote ? t.vote + ' 三讀' : '核對至 ' + t.checked + ' 仍未三讀'}。同號其他預算須分開看。${link('預算法第 51 條','https://www.ly.gov.tw/Pages/Detail.aspx?nodeid=56672&pid=263957')}`
  }
  if (a.late) return '來源明列逾審查期限，這是一筆程序紀錄。沒有逐案核定起算日、休會和展延，無法推算逾期幾天或責任歸屬。'
  if (a.future) return '日期在資料擷取日之後，實際安排仍可能更動。'
  const m = agenda.medians.get(a.group)
  const comparison = m && a.age !== null
    ? `第 11 屆同類、同狀態且有過去或當日紀錄的 ${m.size.toLocaleString()} 個案號，依距紀錄天數排在中間的是 ${m.days} 天。這只能用來挑出值得再查的案子。` : ''
  return comparison + (a.type === '法律案' ? '一般法律案沒有統一的三讀期限。' : '個案期限未核對。') + '沒有新紀錄不代表沒有人處理。'
}
// 只列查核當天有程序差異的紀錄，不把歷史查核當成即時狀態。
function statusCheck(a) {
  if (official?.check) {
    const diff=official.check.differences.find(x=>x.id===a.id)
    if (!diff) return ''
    return esc('立法院資料集 20 列「'+diff.status+'」，LYAPI 列「'+diff.other+'」。請查院會議事錄，才能確認最後通過了哪些內容。')
  }
  const original = {
    '202110172930000':'交付審查','202110196280000':'排入院會(討論事項)',
    '202110223180000':'審查完畢','202110222760000':'審查完畢','202110223610000':'審查完畢',
    '201110222850000':'審查完畢','202110222890000':'審查完畢','202110223790000':'審查完畢',
    '202110225030000':'審查完畢','202110232620000':'排入院會(討論事項)',
  }[a.id]

  if (original && original !== a.status)
    return '2026-12-19 查立法院資料集 20 時記為「' + original + '」，LYAPI 列「' + esc(a.status) + '」，請核對原文。'
  return ''
}
function issueDrawer(id) {
  const a = agenda.rows.find(x => x.id === id)
  const original = link('立法院議案原文', 'https://ppg.ly.gov.tw/ppg/bills/'+id+'/details')
  if (!a) return openDrawer(`<h2 id="drawerTitle">本次清單查無這個案號</h2>${original}`)
  if (mySubs.some(s=>s.startsWith('議案 '+id+' '))) rememberRecord(a)
  const session = a.session ? '第 '+a.session+' 會期' : '會期未列'
  const unit = reviewUnit(a)
  const [role, handler] = workRole(a)
  const related = B.bills.filter(b => b.billNo === id)
  const mismatch=statusCheck(a)
  const watch = '議案 ' + id + ' ' + a.title.slice(0,42) + (a.title.length > 42 ? '…' : '')
  openDrawer(`<p class="kicker">${esc(issueTypeName(a.type))}：${session}</p>
    <h2 id="drawerTitle" class="issue-name">${memberText(a.review?.label || a.title.slice(0,84))}${!a.review && a.title.length > 84 ? '…' : ''}</h2>
    ${a.review || a.title.length > 84 ? `<details><summary>完整案名</summary>${memberText(a.title)}</details>` : ''}
    <p class="note">案號 ${id}　${original}</p>
    <div class="issue-focus">${a.review
      ? `<b>${issueTime(a)}：${esc(a.status)}</b><p>${esc(a.review.answer)}</p><p>下一步　${esc(a.next)}</p>${link('立法院院會紀錄（公報初稿）',a.review.decision.url)}`
      : mismatch
      ? `<b>兩邊紀錄不同，待核對</b><p>${mismatch}</p><p>${link('比對方法',docs+'#health')}</p>`
      : `<b>${esc(a.status)}</b><strong>${issueTime(a)}</strong><p>下一步　${a.next}</p>`}</div>
    <dl class="who">
      <dt>提案或來文</dt><dd>${issueOrg(a)}</dd>
      <dt>${role === '流程' ? '流程所列' : role + '單位'}</dt><dd>${esc(handler)}</dd>
      ${unit && unit !== handler ? `<dt>分工紀錄</dt><dd>${esc(unit)}</dd>` : ''}
      <dt>誰能拍板</dt><dd>${decidingBody(a)}</dd>
      <dt>提案日期</dt><dd>${a.start ? (a.start > agenda.asOf ? '預排 ' : '') + esc(a.start) : '待查'}</dd>
      <dt>${a.review?'議程所列日期':a.future ? '預排日期' : '進度紀錄'}</dt><dd><span>${esc(a.listing?.date || a.date || '日期待查')}</span><span>${esc(a.latest || '單位未列')}</span>${a.room ? '<span>地點：' + esc(a.room) + '</span>' : ''}</dd>
    </dl>
    <p class="note">${timingNote(a)}</p>
    <div class="actions"><button data-watch="${esc(watch)}"></button><button data-share-kind="agenda" data-share-id="${id}" aria-expanded="false">分享議案</button><button id="copyIssue">複製議案詳情連結</button></div>
    <div id="issueCopied" role="status"></div>
    ${related.length ? '<h3>這個送審案號的預算專題</h3>' + related.map(b => `<a class="row" href="#board/${b.slug}">${b.title}</a>`).join('') : ''}
    ${contactList(a)}
    <div id="issueFlow"></div>
    <p class="note">清單擷取於 ${localStamp(agenda.at,true)}（台灣時間），個案另向 LYAPI 查詢，兩者可能有時間差。黨籍依第 11 屆第 6 會期名單。提案與主持會議都不代表個人能決定進度。</p>`)
  $('#copyIssue').onclick = async () => {
    const target = $('#issueCopied')
    const url = location.origin+'/share/agenda/'+id
    try {
      await navigator.clipboard.writeText(url)
      target.textContent = '已複製議案詳情連結。'
    } catch { target.textContent = url }
  }
  showFlow($('#issueFlow'),id,new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'}),a.review)
}
document.addEventListener('click', e => {
  if (e.target.closest('#backIssue')) issueDrawer(location.hash.split('/')[1])
})
$('#drawer').addEventListener('close', () => {
  if ($('#drawer').open || !/^#agenda\/\d{15}$/.test(location.hash)) return
  if (history.state?.returnToFront) return history.back()
  const id = location.hash.split('/')[1]
  history.replaceState(null,'',issueOrigin?.hash || '#agenda')
  const origin = issueOrigin && $(`[data-issue="${issueOrigin.id}"]`)
  if (origin) {
    scrollTo(0,issueOrigin.top)
    origin.focus({preventScroll:true})
  } else {
    const card = $(`[data-issue="${id}"]`) || $('#findIssue')
    card.focus({preventScroll:true})
    card.scrollIntoView({block:'nearest'})
  }
  issueOrigin = null
})
