const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const vm = require('node:vm')

function fixture() {
  const elements = Object.fromEntries(['freezeAgency', 'freezeOrder', 'freezeRows', 'freezeCount', 'freezeReset'].map(id => ['#' + id, {value: id === 'freezeOrder' ? 'desc' : ''}]))
  const ctx = vm.createContext({window: {}, main: {}, $: id => elements[id],
    esc: s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'})[c]),
    docs: 'https://github.com/kcchien/ly-budget-board/blob/main/SOURCES.md',
  })
  vm.runInContext(readFileSync('public/cases.js', 'utf8'), ctx)
  vm.runInContext('function link(label, url) { return `<a href="${esc(url)}">${esc(label)}</a>` }', ctx)
  vm.runInContext(readFileSync('public/freezes.js', 'utf8'), ctx)
  return {ctx, elements, cases: ctx.window.budgetCases}
}

test('五案年度、機關與排序用元數值對應既有凍結額，不拿原編或比例替代', () => {
  const {cases} = fixture()
  const expected = {
    walk: ['內政部', 1500000], college: ['教育部', 60000000],
    doctor: ['退輔會', 3000000], care: ['退輔會', 2000000], uniform: ['國防部', 88401000],
  }
  assert.equal(cases.length, 5)
  for (const c of cases) {
    assert.equal(c.year, 115)
    assert.deepEqual([c.agency, c.frozenAmount], expected[c.slug])
    const match = c.amount.replace(/[ ,]/g, '').match(/^(\d+)萬(?:(\d+)千)?元$/)
    assert.equal(c.frozenAmount, Number(match[1]) * 10000 + Number(match[2] || 0) * 1000)
    assert.ok(c.frozenScope && c.issue && c.condition && c.outcome)
  }
})

test('依數值雙向排序、各機關篩選與無結果，不改變教學順序', () => {
  const {ctx, cases} = fixture()
  const slugs = rows => Array.from(rows, c => c.slug)
  assert.deepEqual(slugs(ctx.selectFreezes(cases)), ['uniform', 'college', 'doctor', 'care', 'walk'])
  assert.deepEqual(slugs(ctx.selectFreezes(cases, '', 'asc')), ['walk', 'care', 'doctor', 'college', 'uniform'])
  assert.deepEqual(slugs(ctx.selectFreezes(cases, '退輔會')), ['doctor', 'care'])
  assert.deepEqual(slugs(ctx.selectFreezes(cases, '退輔會', 'asc')), ['care', 'doctor'])
  for (const agency of ['內政部', '教育部', '國防部']) assert.equal(ctx.selectFreezes(cases, agency).length, 1)
  assert.equal(ctx.selectFreezes(cases, '不存在').length, 0)
  assert.deepEqual(slugs(cases), ['walk', 'college', 'doctor', 'care', 'uniform'])
})

test('篩選、排序、重設事件更新結果與可讀筆數，重設還原全部及由大到小', () => {
  const {ctx, elements: el} = fixture()
  ctx.showFreezes()
  const order = () => [...el['#freezeRows'].innerHTML.matchAll(/data-case="([^"]+)"/g)].map(m => m[1])
  assert.match(el['#freezeCount'].textContent, /5 \/ 5 案/)
  el['#freezeAgency'].value = '退輔會'
  el['#freezeAgency'].onchange()
  assert.deepEqual(order(), ['doctor', 'care'])
  assert.match(el['#freezeCount'].textContent, /2 \/ 5 案：退輔會/)
  el['#freezeOrder'].value = 'asc'
  el['#freezeOrder'].onchange()
  assert.deepEqual(order(), ['care', 'doctor'])
  el['#freezeAgency'].value = '不存在'
  el['#freezeAgency'].onchange()
  assert.match(el['#freezeRows'].innerHTML, /沒有符合的案例/)
  el['#freezeReset'].onclick()
  assert.equal(el['#freezeAgency'].value, '')
  assert.equal(el['#freezeOrder'].value, 'desc')
  assert.deepEqual(order(), ['uniform', 'college', 'doctor', 'care', 'walk'])
})

test('清單保留口徑限制、原件定位、後續紀錄與教學入口，摘要安全轉義', () => {
  const {ctx, cases} = fixture()
  ctx.showFreezes()
  for (const text of ['不是完整清單', '不含刪減案或未通過的提案', '不是現在仍凍結的餘額', '交報告不等於自動解凍']) assert.ok(ctx.main.innerHTML.includes(text))
  for (const c of cases) {
    const html = ctx.freezeCard(c)
    for (const text of [c.amount, c.agency, c.frozenScope, c.issue, c.condition, c.outcome, '2026 年 12 月 19 日', '未核實個別支出或最終成效']) assert.ok(html.includes(ctx.esc(text)), text)
    assert.ok(html.includes(c.pdf + '#page=' + c.issuePage))
    assert.ok(html.includes(c.record || c.minutes + '.pdf#page=' + c.page))
    assert.ok(html.includes('#case/' + c.slug))
    assert.ok(html.includes('/bills/' + c.bill + '/details'))
  }
  assert.ok(ctx.freezeCard({...cases[0], issue: '<script>alert(1)</script>'}).includes('&lt;script&gt;'))
})
