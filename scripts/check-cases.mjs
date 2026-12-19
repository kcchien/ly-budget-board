import {pathToFileURL} from 'node:url'

// 唯讀核對第 11 屆第 6 會期的教學選樣。院會交付委員會不等於同意動支。
const referrals = {
  walk: ['永續提升人行安全計畫', '交內政委員會處理。'],
  college: ['推動及改進大學招生制度', '交教育及文化委員會審查。'],
  doctor: ['偏鄉醫師留任獎勵計畫', '交外交及國防委員會處理。'],
  care: ['安養機構房舍及生活設施整建工程', '交外交及國防委員會處理。'],
  uniform: ['國防部函，為115年度中央政府總預算決議，檢送該部主管第2項決議（三十四）', '交外交及國防委員會處理。'],
}

// 只接受本組案例的「整萬」或「萬加千」格式。先驗證千分位，再拿掉逗號。
function amount(text) {
  if (typeof text !== 'string' || !/^(?:[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+) ?萬(?: ?[1-9] ?千)?元$/.test(text)) {
    throw Error('凍結金額缺漏或格式不符')
  }
  return text.replace(/[ ,]/g, '')
}

function unique(rows, id, matches) {
  const found = rows.filter(matches)
  if (found.length !== 1) throw Error(`資料集 ${id} 對到 ${found.length} 筆，應只有 1 筆`)
  const [row] = found
  if (row.term !== '11' || row.sessionPeriod !== '06') throw Error(`資料集 ${id} 屆期不符`)
  return row
}

function checkOne(item, data) {
  const {slug, bill, pdf} = item
  const [topic, referral] = referrals[slug]
  if (typeof bill !== 'string' || !/^\d{15}$/.test(bill) ||
      !/^https:\/\/ppg\.ly\.gov\.tw\/ppg\/download\/agenda1\/02\/pdf\/11\/06\/\d{2}\/LCEWA01_\d{6}_\d{5}\.pdf$/.test(pdf)) {
    throw Error('本地案號或關係文書網址不符')
  }
  function byBill(id, field) {
    const row = unique(data[id], id, r => String(r.billNo).trim() === bill || r[field] === pdf)
    if (row.billNo !== bill || row[field] !== pdf) throw Error(`資料集 ${id} 案號或 PDF 完整網址不符`)
    return row
  }
  const committee = byBill(46, 'docUrl')
  const agenda = byBill(3, 'pdfUrl')
  const {billName, sessionTimes, agendaNo, meetingNo} = agenda
  if (!/^\d{10}$/.test(meetingNo) || meetingNo !== committee.meetingNo ||
      !/^\d{2}$/.test(sessionTimes) || !/^\d+$/.test(agendaNo) || agenda.meetingTimes !== '') {
    throw Error('會議編號、會次或報告事項編號缺漏或不符')
  }
  if (billName !== committee.billName || !billName?.includes(topic) ||
      !billName.includes('115年度中央政府總預算決議') || billName.split('凍結').length !== 2) {
    throw Error('案名、年度或凍結項目不符')
  }
  // 資料集 23 沒有案號。分別用議程位置與案名查，兩者須指向同一筆。
  const position = r => r.sessionTimes === sessionTimes && r.agendaNo === agendaNo && r.meetingTimes === 'null'
  const record = unique(data[23], 23, r => position(r) || r.billName === billName)
  if (!position(record) || record.billName !== billName || record.resolution !== referral) {
    throw Error('資料集 23 的會次、報告事項編號、案名或院會交付決定不符')
  }
  const expected = amount(item.amount)
  if (slug === 'uniform') {
    if (bill !== '311110236150000' || billName !== topic + '預算凍結書面報告，請查照案。') {
      throw Error('軍服案案號或案名有變更，請回查原件')
    }
    return {status: 'manual', message: `${referral}案名未列金額，請人工核對陸軍報告第 3 頁（本站列 ${item.amount}）`}
  }
  const match = billName.match(/^[^元]+預算凍結(.+)書面報告，請查照案。$/)
  if (!match || amount(match[1]) !== expected) throw Error('案名凍結金額與本站不符或無法辨識')
  return {status: 'match', message: `${referral}案名凍結金額與本站相符（${item.amount}）`}
}

export function checkCases(cases, data) {
  if (cases.length !== Object.keys(referrals).length ||
      !Object.keys(referrals).every(slug => cases.some(c => c.slug === slug)) ||
      new Set(cases.map(c => c.bill)).size !== cases.length ||
      new Set(cases.map(c => c.pdf)).size !== cases.length) {
    throw Error('本地教學選樣缺案、重複或與核對清單不符')
  }
  return cases.map(item => {
    try {
      return checkOne(item, data)
    } catch (error) {
      return {status: 'error', message: error.message}
    }
  })
}

async function main() {
  globalThis.window = {}
  await import('../public/cases.js')
  const cases = window.budgetCases
  const data = {}
  for (const id of [46, 3, 23]) {
    const url = `https://data.ly.gov.tw/odw/ID${id}Action.action?term=11&sessionPeriod=06&sessionTimes=&meetingTimes=&fileType=json`
    const res = await fetch(url, {signal: AbortSignal.timeout(30000)})
    if (!res.ok) throw Error(`資料集 ${id} HTTP ${res.status}`)
    const {dataList} = await res.json()
    if (!Array.isArray(dataList) || !dataList.length) throw Error(`資料集 ${id} 無有效資料`)
    data[id] = dataList
    console.log(`立法院資料集 ${id} 共 ${dataList.length} 筆`)
  }
  const results = checkCases(cases, data)
  const labels = {match: '欄位相符', manual: '待人工核對', error: '核對失敗'}
  results.forEach(({status, message}, i) => {
    console.log(`[${labels[status]}] ${cases[i].name} ${cases[i].bill}　${message}`)
  })
  console.log('僅核對同源索引，未查 PDF 內文、動支或成效。')
  if (results.some(r => r.status === 'error')) process.exitCode = 1
  else if (results.some(r => r.status === 'manual')) process.exitCode = 2
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(error => {
  console.error('核對失敗', error.message)
  process.exitCode = 1
})
