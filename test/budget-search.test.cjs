const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {runInNewContext} = require('node:vm')

function board() {
  const window = {}
  runInNewContext(readFileSync('public/data.js', 'utf8'), {window})
  const source = readFileSync('public/app.js', 'utf8')
  const elements = Object.fromEntries(['billSearch', 'boardCount', 'boardCols'].map(id => [id, {value: ''}]))
  const buttons = ['', 'submitted', 'committee', 'consolidation', 'third', 'promulgated'].map(id => ({
    dataset: {stage: id}, count: {}, setAttribute() {}, querySelector() { return this.count },
  }))
  const api = runInNewContext(source.slice(source.indexOf('const COLS ='), source.indexOf("$('#stageFilter').innerHTML")) +
    '\n({renderBoard, COLS, billNames, setStage: value => {stage = value}})', {
    B: window.BOARD, ICONS: {}, $: selector => elements[selector.slice(1)], $$: () => buttons,
  })
  return {bills: Array.from(window.BOARD.bills), elements, buttons, ...api,
    search(query, stage = '') {
      elements.billSearch.value = query
      api.setStage(stage)
      api.renderBoard()
      assert.equal(elements.billSearch.value, query)
      return [...elements.boardCols.innerHTML.matchAll(/data-bill="([^"]+)"/g)].map(m => m[1])
    },
  }
}

test('預算搜尋台臺與英文大小寫得到相同非空集合，保留原輸入與資料', () => {
  const b = board(), original = JSON.stringify(b.bills)
  for (const [left, right] of [['台灣菸酒', '臺灣菸酒'], ['NCC', 'ncc']]) {
    const ids = b.search(left)
    assert.ok(ids.length > 0)
    assert.equal(new Set(ids).size, ids.length)
    assert.deepEqual(b.search(right), ids)
    assert.deepEqual(b.search('  ' + right + '  '), ids)
    for (const [stage] of b.COLS) {
      assert.deepEqual(b.search(right, stage), ids.filter(id => b.bills.find(bill => bill.slug === id).stage === stage))
      for (const button of b.buttons) {
        assert.equal(button.count.textContent, ids.filter(id => !button.dataset.stage || b.bills.find(bill => bill.slug === id).stage === button.dataset.stage).length)
      }
    }
  }
  assert.equal(JSON.stringify(b.bills), original)
})

test('預算搜尋保留欄位、階段排序、清空與無結果，不擴充簡稱', () => {
  const b = board()
  const all = b.search('')
  assert.deepEqual(all, Array.from(b.COLS).flatMap(([stage]) => b.bills.filter(bill => bill.stage === stage).map(bill => bill.slug)))
  for (const bill of b.bills) {
    for (const text of [bill.title, bill.type, bill.summary, bill.billNo, b.billNames[bill.slug]?.[0]].filter(Boolean)) {
      assert.ok(b.search(text).includes(bill.slug), text)
    }
  }
  assert.deepEqual(b.search('不可能存在的預算測試文字'), [])
  assert.match(b.elements.boardCols.innerHTML, /找不到預算案/)
  assert.match(b.elements.boardCount.textContent, /顯示 0/)
  assert.deepEqual(b.search(''), all)
  assert.deepEqual(b.search('  '), all)
  assert.deepEqual(b.search('衛福部'), b.bills.filter(bill => [bill.title, bill.type, bill.summary, bill.billNo, b.billNames[bill.slug]?.[0] || ''].some(text => text.includes('衛福部'))).map(bill => bill.slug))
})
