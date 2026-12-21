const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {runInNewContext} = require('node:vm')
const source = readFileSync('public/app.js','utf8').split('/* participation:')[1].split('/* subscriptions')[0]
function render() {
  const container = {}
  runInNewContext(source.slice(source.indexOf('const ACT')), {$:()=>container})
  return container.innerHTML
}
test('六卡各自提供具名受理機構、來源、查核日期與可操作入口',()=>{
  const html=render()
  assert.equal((html.match(/<article /g)||[]).length,6)
  assert.equal((html.match(/datetime="2026-12-21"/g)||[]).length,6)
  assert.ok(!/[→←↗・·]/u.test(html))
  assert.equal((html.match(/<h2 id="act-title-/g)||[]).length,6)
  for(const card of html.split('</article>').filter(x=>x.trim())) {
    assert.match(card,/<section aria-label=/)
    assert.match(card,/<a href="https:/)
    assert.match(card,/最後查核/)
  }
  for(const [,url,attrs] of html.matchAll(/<a href="([^"]+)"([^>]*)>/g)) {
    assert.ok(/^(https:\/\/|#|tel:|mailto:)/.test(url))
    if(url.startsWith('https:')) assert.match(attrs,/target="_blank" rel="noopener"/)
    else assert.ok(!attrs.includes('target='))
  }
  const sources=readFileSync('SOURCES.md','utf8')
  for(const [,url] of html.matchAll(/href="(https:[^"]+)"/g)) assert.ok(sources.includes(url),url)
})
test('正式受理、旁聽、觀看與民間團體明示不同限制，聯絡方式可選取及啟動',()=>{
  const html=render()
  for(const text of ['以書面函寄','一般電子郵件不能代替','國會參訪','不受理請願','沒有全院統一','60 天','5,000','不代表政策必定實施','私人糾紛','保密','120 小時','民間團體','政府機關']) assert.ok(html.includes(text),text)
  assert.match(html,/href="tel:\+886223585858">02-2358-5858/)
  assert.match(html,/href="tel:\+886223927799">信箱諮詢 02-2392-7799/)
  assert.match(html,/href="mailto:ccw@ccw.org.tw">ccw@ccw.org.tw/)
  assert.ok(!/<form|<button/.test(html))
})
