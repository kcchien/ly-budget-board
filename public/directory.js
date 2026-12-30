// 過去會期的議案仍會列出已離職的委員。不要把他們算進第 6 會期的名單。
const formerMembers = [
  ['吳春城','民眾黨','2025-02-27',46770], ['李貞秀','民眾黨','2026-04-13',56478],
  ['麥玉珍','民眾黨','2026-02-01',46756], ['林國成','民眾黨','2026-02-01',46784],
  ['張啓楷','民眾黨','2026-02-01',46803], ['黃珊珊','民眾黨','2026-02-01',46830],
  ['黃國昌','民眾黨','2026-02-01',46832], ['林憶君','民眾黨','2026-02-01',46864],
  ['游錫堃','民進黨','2024-02-02',46825], ['洪申翰','民進黨','2024-11-25',46865],
]
const people = new Map()
const roster = []
let namePattern
function indexMembers() {
  for (const [name,party,left,id] of formerMembers)
    people.set(name, {name,party,left,profile:'https://www.ly.gov.tw/Pages/List.aspx?nodeid='+id})
  for (const c of B.committees) {
    for (const m of MEMBERS[c.slug] || []) {
      const person = {...m, committee:c}
      people.set(m.name,person)
      roster.push(person)
    }
  }
  roster.sort((a,b)=>a.name.localeCompare(b.name,'zh-Hant-TW'))
  for (const [alias, name] of Object.entries({
    '鄭天財Sra Kacaw':'鄭天財SraKacaw','鄭天財 Sra Kacaw':'鄭天財SraKacaw','鄭天財':'鄭天財SraKacaw',
    '伍麗華Saidhai Tahovecahe':'伍麗華','伍麗華 Saidhai Tahovecahe':'伍麗華','伍麗華Saidhai‧Tahovecahe':'伍麗華',
    '陳秀寶':'陳秀寳','謝衣鳳':'謝衣鳯','張啟楷':'張啓楷',
  })) if (people.has(name)) people.set(alias,people.get(name))
  const names = [...people.keys()].sort((a,b)=>b.length-a.length)
  namePattern = new RegExp(names.map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'gu')
}
function personButton(name, party, extra='') {
  const person = people.get(name)
  return `<button type="button" class="person" data-member="${esc(person?.name || name)}" aria-haspopup="dialog">${party ? memberName(name, party) : esc(name)}${extra}</button>`
}
// 只用在立院人名欄位和有明確立委身分的文字，不在一般新聞裡猜同名者。
function memberText(text, dots=false) {
  if (!namePattern) return esc(text)
  return esc(text).replace(namePattern, name => personButton(name, dots && people.get(name).party))
}
const platforms = {
  facebook:['Facebook','<path fill="currentColor" stroke="none" d="M14 22V13h3l.6-4H14V7q0-2 2-2h2V1.5L15 1Q10 1 10 7v2H7v4h3v9z"/>'],
  instagram:['Instagram','<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.1"/>'],
  threads:['Threads','<path d="M20 8C18-1 3-1 3 12s15 12 16 5c1-6-10-8-10-3s8 3 6-4c-.6-2.5-4-3-6-1"/>'],
  youtube:['YouTube','<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>'],
  website:['個人網站',ICONS.globe],
}
function socialLinks(m) {
  const items = Object.entries(platforms).map(([key,[baseLabel,icon]])=>{
    const label = key==='website' && m.websiteLabel ? esc(m.websiteLabel) : baseLabel
    const url = m.links?.[key]
    if (!url?.startsWith('https://')) return ''
    return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(m.name)} 的 ${label}（另開分頁）"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>${label}<svg class=action-icon viewBox=0,0,24,24 aria-hidden=true focusable=false><path d=M14,3H21V10M21,3L10,14M10,3H3V21H21V14 /></svg></a>`
  }).join('')
  return items ? `<div class="social">${items}</div>` : '<span class="note">尚未核實公開帳號，可點姓名查立法院資料。</span>'
}
function setupDirectory() {
  for (const c of B.committees) $('#dirTeam').add(new Option(c.short,c.slug))
  for (const party of new Set(roster.map(m=>m.party))) $('#dirParty').add(new Option(party,party))
  for (const [key,[label]] of Object.entries(platforms)) $('#dirSite').add(new Option(label,key))
  const listed = roster.filter(m=>Object.keys(m.links || {}).length)
  const total = listed.reduce((sum,m)=>sum+Object.keys(m.links).length,0)
  $('#dirStats').innerHTML = `<b>${listed.length} <small>/ ${roster.length} 位</small></b><span>已收錄 ${total} 個公開連結</span>`
  $('#dirTop').onclick = ()=>{
    $('#dirFilters').scrollIntoView()
    $('#dirQuery').focus({preventScroll:true})
  }
  $('#dirQuery').oninput = renderDirectory
  for (const select of $$('#dirFilters select')) select.onchange = renderDirectory
  $('#dirReset').onclick = ()=>{
    $('#dirQuery').value = ''
    $$('#dirFilters select').forEach(el=>el.selectedIndex=0)
    renderDirectory()
    $('#dirQuery').focus()
  }
  if (location.hash === '#directory') renderDirectory()
}
function normalizeMember(s) {
  return s.replace(/[\s‧·]/g,'').replaceAll('台','臺').replaceAll('寳','寶').replaceAll('鳯','鳳').toLowerCase()
}
// 名單只登記「伍麗華」，讀者會貼議案上的全名，所以別名也一起比對。
function memberMatches(m, q, district='') {
  return [...people].some(([name,person]) => person === m && normalizeMember(name+district).includes(normalizeMember(q)))
}
function renderDirectory() {
  if (!roster.length) return
  const q = $('#dirQuery').value
  const team = $('#dirTeam').value, party = $('#dirParty').value, site = $('#dirSite').value
  const rows = roster.filter(m => {
    if (team && m.committee.slug !== team || party && m.party !== party) return false
    if (!memberMatches(m, q, m.district)) return false
    const hasLinks = Object.keys(m.links || {}).length > 0
    return site === 'all' || (site === 'listed' ? hasLinks : site === 'missing' ? !hasLinks : m.links?.[site])
  })
  $('#dirCount').textContent = rows.length ? `找到 ${rows.length} 位立委` : '找不到符合的立委，試試清除篩選。'
  $('#dirRows').innerHTML = rows.map(m=>`<li>
    <div>${personButton(m.name,m.party)}<div class="note metadata"><span>${esc(m.party)}</span><span>${esc(m.committee.short)}</span></div></div>
    <span class="district">${esc(m.district)}</span>${socialLinks(m)}
  </li>`).join('')
}
function issueLink(id,title) {
  const label = memberText(title)
  return label === esc(title) ? `<a href="#agenda/${id}">${label}</a>`
    : `<b>${label} <a href="#agenda/${id}">看議案</a></b>`
}
function namedSource(title,url,label) {
  // 一般新聞只在頭銜能對上的地方連到資料卡。
  if (!namePattern) return link(title,url)
  const text = label !== '新聞原文' ? memberText(title)
    : esc(title).replace(namePattern, (name,i,s)=>/立委|召委|立法院長|立法院副院長/.test(s.slice(Math.max(0,i-5),i)) ? personButton(name) : name)
  return text === esc(title) ? link(title,url) : text+' '+link(label,url)
}
