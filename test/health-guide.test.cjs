const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {runInNewContext} = require('node:vm')

test('健康導覽在動態健康容器外，來源中斷仍保留案號、原件與查證步驟', () => {
  const html = readFileSync('public/index.html', 'utf8')
  const guide = html.match(/<details id="dataGuide">([\s\S]*?)<\/details>/)[1]
  assert.ok(html.indexOf('</details>', html.indexOf('id="dataGuide"')) < html.indexOf('<div id="health">'))
  assert.match(guide, /<summary>這些資料怎麼來？<\/summary>/)
  assert.equal((guide.match(/<li>/g) || []).length, 3)
  for (const text of ['自動更新', '人工整理', '待核對', '更新時間不等於進度時間', '沿用舊資料', '備份資料']) assert.ok(guide.includes(text))
  const links = [...guide.matchAll(/<a href="([^"]+)"([^>]+)>/g)]
  for (const [, , attrs] of links) {
    assert.match(attrs, /target="_blank"/)
    assert.match(attrs, /rel="noopener"/)
  }
  for (const href of ['/api/agenda', '#agenda/311110241590000', 'https://ppg.ly.gov.tw/ppg/bills/311110241590000/details']) {
    assert.ok(links.some(([, url]) => url === href), href)
  }
  const sources = readFileSync('SOURCES.md', 'utf8')
  const pdf = links.find(([,url]) => url.includes('.pdf'))[1]
  assert.ok(sources.includes(pdf))
  assert.ok(sources.includes('`311110241590000`'))
  for (const [, url] of links.filter(([,url]) => url.includes('SOURCES.md#'))) {
    assert.ok(sources.includes('id="' + url.split('#')[1] + '"'))
  }
})

test('健康服務失敗不移除導覽，收起後將鍵盤焦點還給入口', async () => {
  let focused = false
  const guide = {open:true, querySelector:()=>({focus:()=>{focused=true}})}
  const close = {}, health = {}
  const nodes = {'#dataGuide':guide, '#closeDataGuide':close, '#health':health}
  const ctx = {location:{hash:'#health'}, $:id=>nodes[id] || {}, AbortSignal,
    fetch:async()=>{throw Error('來源中斷')}}
  runInNewContext(readFileSync('public/health.js', 'utf8'), ctx)
  await ctx.loadHealth()
  assert.match(health.innerHTML, /暫時查不到更新狀態/)
  assert.equal(guide.open, true)
  close.onclick()
  assert.equal(guide.open, false)
  assert.equal(focused, true)
})
