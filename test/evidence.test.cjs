const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const {readFileSync} = require('node:fs')

function fixture() {
  const ctx = vm.createContext({main: {}, esc: s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'})[c])})
  vm.runInContext('function link(label, url) { return `<a href="${esc(url)}">${esc(label)}</a>` }', ctx)
  vm.runInContext(readFileSync('public/evidence.js', 'utf8'), ctx)
  return ctx
}

test('不須作答即可閱讀同一筆預算的身分、決議編號與四種獨立結果', () => {
  const ctx = fixture()
  ctx.showWalkEvidence()
  const html = ctx.main.innerHTML
  for (const text of ['115 年度', '內政部國土管理署及所屬', '業務費', '內政部主管第 2 項新增決議（六）', '311110241590000', '2026-12-21']) assert.ok(html.includes(text), text)
  for (const text of ['已交報告：已核實函送紀錄', '同意解凍：已核實得以動支紀錄', '確實支出：未核實', '達到成效：未核實']) assert.ok(html.includes(text), text)
  assert.doesNotMatch(html, /<(?:section|article|details|div|p)\b[^>]*\shidden(?:[\s=>])/)
  assert.ok(html.includes('#case/walk'))
  assert.ok(html.includes('#freezes'))
})

test('每段列日期界線、官方 PDF 頁碼及證據缺口，不把引用當成原件', () => {
  const ctx = fixture()
  const data = vm.runInContext('walkEvidence', ctx)
  assert.equal(data.steps.length, 5)
  for (const step of data.steps) {
    assert.ok(step.date && step.gap && step.locator)
    assert.equal(new URL(data[step.source]).hostname, 'ppg.ly.gov.tw')
    assert.ok(Number.isInteger(step.page) && step.page > 0)
  }
  ctx.showWalkEvidence()
  const html = ctx.main.innerHTML
  for (const text of ['原始提案單', '審查總報告第一冊第 84 至 85 頁原件', '發函日也不等於委員會收件日', '不當成表決日或實際撥款日', '869 案是機關對整體計畫的陳述', '未核實實際延誤因果']) assert.ok(html.includes(text), text)
  assert.match(html, /00152.pdf#page=3/)
  assert.match(html, /1154002128_0_0.pdf#page=1/)
})

test('證據文字轉義，教學保留既有作答與查證入口', () => {
  const ctx = fixture()
  vm.runInContext('walkEvidence.steps[0].text = "<img src=x onerror=alert(1)>"', ctx)
  ctx.showWalkEvidence()
  assert.ok(!ctx.main.innerHTML.includes('<img'))
  assert.ok(ctx.main.innerHTML.includes('&lt;img'))
  const lesson = readFileSync('public/learn.js', 'utf8')
  assert.ok(lesson.includes('href="#evidence"'))
  assert.ok(lesson.includes("else if (k === 'evidence') showWalkEvidence()"))
  for (const text of ['如果是你，這筆錢該怎麼審', 'decisionResult', '回去改選']) assert.ok(lesson.includes(text))
  const index = readFileSync('public/index.html', 'utf8')
  assert.ok(index.indexOf('src="evidence.js"') < index.indexOf('src="learn.js"'))
})
