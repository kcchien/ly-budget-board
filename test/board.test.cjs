const test = require('node:test')
const assert = require('node:assert/strict')
global.window = {}
require('../public/data.js')
const {bills, ccw} = window.BOARD
const members = Object.values(require('../public/members.json')).flat()

test('立委黨籍與第 11 屆第 5 會期評鑑原圖', () => {
  const party = name => members.find(m => m.name === name)?.party
  assert.equal(party('陳雪生'), '國民黨')
  assert.equal(party('陳超明'), '無黨籍')
  const names = '王美惠 李柏毅 張宏陸 黃捷 沈伯洋 林楚茵 陳冠廷 羅美玲 邱志偉 陳亭妃 賴瑞隆 鍾佳濱 李坤城 郭國文 賴惠員 伍麗華 吳沛憶 吳思瑤 郭昱晴 陳培瑜 李昆澤 林俊憲 徐富癸 范雲 莊瑞雄 張雅琳 王正旭 林月琴 林淑芬 黃秀芳'
  assert.deepEqual([...ccw.excellent].sort(), names.split(' ').sort())
})

test('預算案每位召委的姓名與黨籍都符合該委員會名單', () => {
  const roster = require('../public/members.json')
  for (const {slug, conveners} of window.BOARD.committees) {
    for (const [name, party] of conveners) {
      const member = roster[slug].find(m => m.name === name)
      assert.ok(member && member.party, name)
      assert.equal(party, member.party, name)
    }
  }
})

test('案件網址唯一，送審檔與公布證據分開', () => {
  assert.equal(new Set(bills.map(b => b.slug)).size, bills.length)
  for (const bill of bills) {
    assert.ok(bill.refs.some(([,url]) => url.startsWith('https://ppg.ly.gov.tw/ppg/download/')))
    for (const [, url] of bill.refs) assert.equal(new URL(url).protocol, 'https:')
    if (bill.stage === 'promulgated') {
      assert.ok(bill.refs.some(([,url]) => new URL(url).hostname === 'www.president.gov.tw'))
      assert.ok(bill.dates.some(([,label]) => label === '總統公布'))
    }
  }
  for (const [slug, date] of Object.entries({
    '115-supplementary':'2026-11-27', 'special-forward':'2025-07-02',
    'special-typhoon':'2025-09-12', 'special-mataian':'2025-12-19', 'special-defense':'2026-06-01'
  })) {
    const bill = bills.find(b => b.slug === slug)
    assert.equal(bill.stage, 'promulgated')
    assert.ok(bill.dates.some(([day,label]) => day === date && label === '總統公布'))
  }
})

test('真實案例逐案對到來源文件、頁碼和凍結金額', () => {
  require('../public/cases.js')
  const source = require('node:fs').readFileSync('SOURCES.md', 'utf8')
  const cases = window.budgetCases
  assert.equal(new Set(cases.map(c => c.slug)).size, cases.length)
  assert.deepEqual(Object.fromEntries(cases.map(c => [c.bill, c.amount])), {
    '311110241590000': '150 萬元',
    '311110237870000': '6,000 萬元',
    '321110239300000': '300 萬元',
    '321110239330000': '200 萬元',
    '311110236150000': '8,840 萬 1 千元',
  })
  for (const c of cases) {
    const row = source.split('\n').find(line => line.includes('#case/' + c.slug + ')'))
    assert.ok(row?.includes(c.bill) && row.includes(c.pdf + '#page=' + c.issuePage))
    assert.ok(c.replyPage >= c.issuePage && c.issuePage > 0)
    assert.ok(c.condition && c.outcome && c.follow)
    if (c.minutes) assert.ok(source.includes(c.minutes + '.pdf#page=' + c.page))
    if (c.record) assert.ok(source.includes(c.record))
  }
})

test('四堂入門課的網址、插圖、解題提示與查證連結', () => {
  const {readFileSync} = require('node:fs')
  const source = readFileSync('public/civics.js', 'utf8')
  const lessons = require('node:vm').runInNewContext(source + '\nlessons', {link: label => label})
  const art = readFileSync('public/civic-art.svg', 'utf8')
  const references = readFileSync('SOURCES.md', 'utf8')
  assert.ok(references.includes('id="civics"'))
  assert.deepEqual(Array.from(lessons, l => l.id), ['work', 'calendar', 'people', 'news'])
  for (const lesson of lessons) {
    assert.ok(art.includes('<symbol id="' + lesson.id + '"'))
    assert.equal(lesson.choices.length, 2)
    assert.ok(lesson.choices[lesson.answer])
    assert.ok(lesson.hint && lesson.why && lesson.hint !== lesson.why)
    assert.ok(references.includes(lesson.source[1]))
  }
})

test('每位立委有獨立的立法院個人頁，公開帳號不重複且平台正確', () => {
  const hosts = {
    facebook: ['www.facebook.com'], instagram: ['www.instagram.com'], threads: ['www.threads.com'],
    youtube: ['www.youtube.com'],
    website: ['www.shesinging.tw','chiao.tw','www.pumashen.com','www.kuantingvision.com',
      'hope-chiu2012.blogspot.com','juchunko.com','hung-mong-kai.vercel.app','www.jackylone.com.tw',
      'www.zenolai.tw','a-chun.tw','taichungway.tw','kochihen2026.tw','portaly.cc'],
  }
  const seen = new Set()
  assert.equal(members.length,113)
  assert.equal(new Set(members.map(m=>m.name)).size,113)
  for (const m of members) {
    assert.ok(m.district)
    assert.match(m.checkedAt,/^\d{4}-\d{2}-\d{2}$/)
    assert.match(m.profile,/^https:\/\/www\.ly\.gov\.tw\/Pages\/List\.aspx\?nodeid=\d{5}$/)
    assert.ok(!seen.has(m.profile),m.name)
    seen.add(m.profile)
    for (const [kind,raw] of Object.entries(m.links)) {
      const url = new URL(raw)
      assert.equal(url.protocol,'https:')
      assert.ok(hosts[kind]?.includes(url.host),raw)
      assert.ok(!url.username && !url.password && !url.hash)
      if (url.search) assert.match(raw,/^https:\/\/www\.facebook\.com\/profile\.php\?id=\d+$/)
      assert.ok(!seen.has(raw),raw)
      seen.add(raw)
    }
  }
})

test('同案的多位委員、姓名異體字及前立委連往正確資料卡', () => {
  const source = require('node:fs').readFileSync('public/directory.js','utf8')
  const ctx = {B:window.BOARD, MEMBERS:require('../public/members.json'), ICONS:{},
    esc: s=>s.replaceAll('<','&lt;'),memberName: name=>name}
  const {people,roster,memberText,socialLinks} = require('node:vm').runInNewContext(
    source+'\nindexMembers();({people,roster,memberText,socialLinks})',ctx)
  assert.equal(roster.length,113)
  assert.equal(new Set([...people.values()].filter(p=>p.left)).size,10)
  for (const m of roster) {
    assert.equal(people.get(m.name).profile,m.profile)
    assert.ok(memberText(m.name).includes('data-member="'+m.name+'"'))
    if (m.websiteLabel) assert.ok(socialLinks(m).includes(m.websiteLabel))
    for (const url of Object.values(m.links)) assert.ok(socialLinks(m).includes(url))
  }
  assert.equal(people.get('鄭天財Sra Kacaw'),people.get('鄭天財SraKacaw'))
  assert.equal(people.get('陳秀寶'),people.get('陳秀寳'))
  assert.equal(people.get('洪申翰').left,'2024-11-25')
  const html=memberText('委員張雅琳、許宇甄、鄭天財Sra Kacaw等人 <script>')
  assert.deepEqual([...html.matchAll(/data-member="([^"]+)"/g)].map(m=>m[1]),['張雅琳','許宇甄','鄭天財SraKacaw'])
  assert.ok(!html.includes('<script>'))
})

test('立委名單和委員會頁用議案上的族名全名也找得到本人，其他查法不變', () => {
  const read = file => require('node:fs').readFileSync('public/'+file,'utf8')
  const app = read('app.js'), MEMBERS = require('../public/members.json')
  const nodes = {'#dirSite':{value:'all'}}
  const buttons = members.map(m => ({dataset:{member:m.name},style:{}}))
  const page = require('node:vm').runInNewContext(read('directory.js')
    + app.slice(app.indexOf("let partyFilter = ''"),app.indexOf('/* classroom */')) + `
    indexMembers()
    ;({memberText,
      directory(q) { $('#dirQuery').value = q; renderDirectory(); return $('#dirCount').textContent },
      committees(q,party='') { $('#memberSearch').value = q; partyFilter = party; applyMemberFilter(); return $('#memberResult').textContent }})`,
    {B:window.BOARD, MEMBERS, ICONS:{}, esc:String, memberName:name=>name,
      $:id=>nodes[id] ??= {value:''}, $$:s=>s==='#committeeList .member' ? buttons : []})
  const found = () => buttons.filter(b => b.style.display !== 'none').map(b => b.dataset.member)
  for (const [name,...queries] of [
    ['伍麗華','伍麗華','伍麗華Saidhai Tahovecahe','伍麗華 Saidhai Tahovecahe','伍麗華Saidhai‧Tahovecahe','伍麗華Saidhai·Tahovecahe','tahovecahe'],
    ['鄭天財SraKacaw','鄭天財','鄭天財Sra Kacaw','鄭天財SraKacaw'],
    ['陳秀寳','陳秀寶','陳秀寳'], ['沈伯洋','沈伯洋',' 沈 伯洋 '],
  ]) for (const q of queries) {
    assert.equal(page.directory(q),'找到 1 位立委',q)
    assert.equal(page.committees(q),'找到 1 位委員',q)
    assert.deepEqual(found(),[name],q)
  }
  assert.equal(page.directory('伍麗華山地原住民'),'找到 1 位立委')
  assert.equal(page.directory('台北市'),`找到 ${members.filter(m => m.district.includes('臺北市')).length} 位立委`)
  assert.equal(page.directory(''),'找到 113 位立委')
  assert.equal(page.directory('伍麗華Saidhai不存在'),'找不到符合的立委，試試清除篩選。')
  assert.equal(page.committees('不存在'),'找到 0 位委員')
  assert.equal(page.committees('伍麗華Saidhai‧Tahovecahe','國民黨'),'找到 0 位委員')
  assert.equal(page.committees('','民眾黨'),`找到 ${members.filter(m => m.party === '民眾黨').length} 位委員`)
  // 議案詳情照原文顯示全名，整個名字連到同一張資料卡。
  assert.match(page.memberText('委員伍麗華Saidhai‧Tahovecahe等2人'),/^委員<button[^>]+data-member="伍麗華"[^>]*>伍麗華Saidhai‧Tahovecahe<\/button>等2人$/)
})

test('八組分項進度附查證日期與來源，經濟已初審完，財政分開列初審完與詢答',()=>{
  const {committees}=window.BOARD
  assert.equal(committees.length,8)
  for (const c of committees) {
    assert.ok(c.progress.length>=2)
    for (const [agency,stage,date,id] of c.progress) {
      assert.ok(agency && stage)
      assert.match(date,/^\d\d\/\d\d$/)
      assert.match(id,/^(?:\d{10}|https:\/\/news\.ltn\.com\.tw\/news\/politics\/breakingnews\/\d+|https:\/\/ivod\.ly\.gov\.tw\/Play\/Full\/1M\/\d+)$/)
    }
    const stages=[...new Set(c.progress.map(row=>row[4].stage))].sort()
    if (c.slug==='economy') assert.deepEqual(stages,[2])
    if (c.slug==='finance') assert.deepEqual(stages,[0,2])
  }
})
