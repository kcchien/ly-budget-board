import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {checkCases} from '../scripts/check-cases.mjs'

globalThis.window = {}
await import('../public/cases.js')
const cases = window.budgetCases

function fixture() {
  const data = {46: [], 3: [], 23: []}
  const military = '交外交及國防委員會處理。'
  const samples = {
    walk: ['內政部', '「永續提升人行安全計畫」之「業務費」', '150萬元', '交內政委員會處理。'],
    college: ['教育部', '「推動及改進大學招生制度」', '6000萬元', '交教育及文化委員會審查。'],
    doctor: ['退輔會', '「偏鄉醫師留任獎勵計畫」', '300萬元', military],
    care: ['退輔會', '「安養機構房舍及生活設施整建工程」', '200萬元', military],
    uniform: ['國防部', '該部主管第2項決議（三十四）', '', military],
  }
  for (const [i, item] of cases.entries()) {
    const [agency, subject, amount, resolution] = samples[item.slug]
    const billName = `${agency}函，為115年度中央政府總預算決議，檢送${subject}預算凍結${amount}書面報告，請查照案。`
    const base = {billName, term: '11', sessionPeriod: '06'}
    const bill = {...base, billNo: item.bill, meetingNo: '2026102170'}
    const agenda = {sessionTimes: '04', agendaNo: String(148 + i)}
    data[46].push({...bill, docUrl: item.pdf})
    data[3].push({...bill, ...agenda, meetingTimes: '', pdfUrl: item.pdf})
    data[23].push({...base, ...agenda, meetingTimes: 'null', resolution})
  }
  return data
}

test('同一會期三份索引可比對四筆，軍服案必須人工查原件', () => {
  const results = checkCases(cases, fixture())
  assert.deepEqual(results.map(r => r.status), ['match', 'match', 'match', 'match', 'manual'])
  assert.match(results[4].message, /案名未列金額/)
})

test('命令列不能略過核對，資料異常的結束碼優先於待人工核對', () => {
  const script = fileURLToPath(new URL('../scripts/check-cases.mjs', import.meta.url))
  const data = fixture()
  const run = () => spawnSync(process.execPath, ['--input-type=module', '-e', `
    import {pathToFileURL} from 'node:url'
    const data = JSON.parse(process.argv[2])
    globalThis.fetch = async url => {
      const id = url.match(/ID([0-9]+)Action/)[1]
      return {ok: true, json: async () => ({dataList: data[id]})}
    }
    await import(pathToFileURL(process.argv[1]))
  `, script, JSON.stringify(data)], {encoding: 'utf8'})
  const manual = run()
  assert.equal(manual.status, 2, manual.stderr)
  assert.match(manual.stdout, /待人工核對.*軍服供應/)
  data[46].shift()
  const missing = run()
  assert.equal(missing.status, 1, missing.stderr)
  assert.match(missing.stdout, /核對失敗.*人行道/)
})

test('本地案例少一案、重複或漏填金額不得通過', () => {
  const data = fixture()
  assert.throws(() => checkCases(cases.slice(1), data), /缺案/)
  for (const key of ['bill', 'pdf', 'slug']) {
    const copy = structuredClone(cases)
    copy[1][key] = copy[0][key]
    assert.throws(() => checkCases(copy, data), /重複/)
  }
  assert.ok(checkCases(cases.map(c => ({...c, amount: ''})), data).every(r => r.status === 'error'))
})

test('三份資料任一缺列、重複、同案衝突或會期錯誤都要攔下', () => {
  for (const id of [3, 23, 46]) {
    for (const change of [
      rows => rows.shift(),
      rows => rows.push({...rows[0]}),
      rows => rows.push({...rows[0], billName: '另一案', docUrl: '', pdfUrl: ''}),
      rows => { rows[0].sessionPeriod = '05' },
      rows => { rows[0].billName = undefined },
    ]) {
      const data = fixture()
      change(data[id])
      assert.equal(checkCases(cases, data)[0].status, 'error')
    }
  }
})

test('案號與 PDF 完整網址都必須相符，不接受拼接網址、跨案或缺值', () => {
  for (const [id, key] of [[46, 'docUrl'], [3, 'pdfUrl']]) {
    for (const value of ['', undefined, cases[1].pdf, cases[0].pdf + '?fake=1', 'https://example.org/' + cases[0].pdf.split('/').at(-1)]) {
      const data = fixture()
      data[id][0][key] = value
      assert.equal(checkCases(cases, data)[0].status, 'error')
    }
    const data = fixture()
    data[id][0].billNo = cases[1].bill
    assert.equal(checkCases(cases, data)[0].status, 'error')
  }
})

test('三份案名相同仍須核對完整金額，不可拿尾數、不同單位或第二筆金額代替', () => {
  for (const value of ['', '1150萬元', '150億元', '150萬1千元', '1,50萬元', '150萬元及200萬元', '0.150萬元', '約150萬元']) {
    const data = fixture()
    for (const rows of Object.values(data)) rows[0].billName = rows[0].billName.replace('150萬元', value)
    assert.equal(checkCases(cases, data)[0].status, 'error', value)
  }
})

test('院會決定須核對會次、事項編號、案名與交付對象，軍服案無豁免', () => {
  for (const patch of [{sessionTimes: '03'}, {agendaNo: ''}, {billName: ''}, {resolution: '交內政委員會處理。'}]) {
    const data = fixture()
    Object.assign(data[23][4], patch)
    assert.equal(checkCases(cases, data)[4].status, 'error')
  }
})
