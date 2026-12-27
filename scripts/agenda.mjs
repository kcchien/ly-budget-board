import {readJSON,SourceError,isolatedLimit} from './source.mjs'

const validId = id => typeof id === 'string' && /^\d{15}$/.test(id)
const validDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d))

// LYAPI 的最新進度日期取各步驟最晚的開會日，一次院會開好幾天時會落在決定之後，連還沒到的日子也算。
// 已經有結果的步驟，改取最後一個還有可能的開會日：不晚於 LYAPI 抓到這筆紀錄的時候，三讀也不晚於咨請總統公布。
// 這只排除不可能的日期，來源沒寫是哪一天決定。
function latestProgress(b) {
  const steps = b.議案流程 || [], status = b.議案狀態.trim()
  const date = b.最新進度日期 || null
  const passed = status === '三讀' && steps.findLast(s => s.狀態 === '三讀' && s.日期?.length)
  const step = passed || steps.findLast(s => date && s.日期?.includes(date))
  if (step?.狀態 !== status || status.startsWith('排入')) return {step, date}
  const days = step.日期.filter(validDate).sort()
  // 用 UTC 日期比：換日在台灣早上八點，早於院會開會的九點，清晨抓到的結果就不會算成當天。
  const seen = new Date(Date.parse(b.資料抓取時間) || Date.now()).toISOString().slice(0, 10)
  const sent = passed ? steps.filter(s => s.狀態 === '咨請公布').flatMap(s => s.日期 || []).filter(d => validDate(d) && d >= days[0]) : []
  const limit = [seen, ...sent].sort()[0]
  return {step, date: days.findLast(d => d <= limit) || date}
}

// 依議案類別分批。直接按會期抓取會漏掉未填會期的議案。
export async function collectAgenda(request = fetch) {
  async function read(filters, limit, group = false) {
    const q = new URLSearchParams({屆: 11, limit})
    if (group) q.set('agg', group === true ? '議案類別,議案狀態' : group)
    for (const [key, values] of Object.entries(filters))
      for (const value of values) q.append(key, value)
    for (const key of '議案編號 屆 會期 議案類別 議案名稱 提案單位/提案委員 議案狀態 最新進度日期 提案日期 議案流程 提案人 資料抓取時間'.split(' '))
      q.append('output_fields', key)
    return readJSON(request, 'https://v2.ly.govapi.tw/bills?' + q, 'LYAPI 議案')
  }
  const summary = await read({}, 1, true)
  const groups = summary.aggs[0].buckets
  const batches = []
  function partition(groups, field, base = {}) {
    let current
    for (const group of groups) {
      if (group.count > 10000) {
        if (field !== '議案類別') throw new SourceError('LYAPI 議案超過單次查詢上限')
        partition(summary.aggs[1].buckets.filter(x => x[field] === group[field]), '議案狀態', {[field]: [group[field]]})
        continue
      }
      if (!current || current.count + group.count > 9000) {
        current = {filters: {...base, [field]: []}, count: 0}
        batches.push(current)
      }
      current.filters[field].push(group[field])
      current.count += group.count
    }
  }
  partition(groups, '議案類別')
  const rooms = new Map()
  const query = new URLSearchParams({屆:11,limit:10000})
  for (const field of ['會議代碼','會議資料.日期','會議資料.會議地點']) query.append('output_fields',field)
  const {total,meets} = await readJSON(request, 'https://v2.ly.govapi.tw/meets?' + query, 'LYAPI 會議')
  if (!total || total !== meets.length) throw new SourceError('LYAPI 會議筆數不符')
  for (const meet of meets) {
    for (const day of meet.會議資料 || []) {
      const key = meet.會議代碼 + '/' + day.日期
      const place = day.會議地點?.trim()
      if (place) rooms.set(key, rooms.has(key) && rooms.get(key) !== place ? null : place)
    }
  }
  const ids = new Set()
  const rows = []
  const skipped = []
  const received = []
  for (const {filters, count} of batches) {
    const data = await read(filters, count)
    if (count !== data.total || data.bills.length !== count) throw new SourceError('LYAPI 議案分批筆數不符')
    // 對帳只保留識別欄位，避免整屆流程原文在 Worker 記憶體重複留存。
    received.push(...data.bills.map(b => ({議案編號:b.議案編號,屆:b.屆,議案類別:b.議案類別,議案狀態:b.議案狀態})))
    for (const b of data.bills) {
      const id = b.議案編號
      if (![b.提案日期, b.最新進度日期].every(d => !d || validDate(d)) ||
          (b.會期 != null && !Number.isInteger(b.會期)) || !Array.isArray(b.提案人 || []) ||
          b.屆 !== 11 || !validId(id) || ids.has(id) ||
          ![b.議案名稱,b.議案類別,b.議案狀態,b['提案單位/提案委員']].every(s => typeof s === 'string' && s.trim())) {
        skipped.push(validId(id) ? id : '案號格式不符')
        continue
      }
      ids.add(id)
      const units = new Set()
      for (const step of b.議案流程 || []) {
        const unit = step.狀態?.match(/^排入院會\s*[（(]交([^()（）]{1,90}委員會)[）)]$/)?.[1]
        if (unit) units.add(unit)
      }
      const {step, date} = latestProgress(b)
      const latest = step?.['院會/委員會']
      const room = step?.會議代碼 && rooms.get(step.會議代碼 + '/' + date)
      rows.push({id, units:[...units], room:room || null, latest:latest || null, proposers:b.提案人 || [], title:b.議案名稱, org:b['提案單位/提案委員'], type:b.議案類別, status:b.議案狀態.trim(),
        session:b.會期 || null, start:b.提案日期 || null, date})
    }
  }
  let reconciliation
  if (received.length !== summary.total) {
    reconciliation = await reconcileCategories(summary.total, received, skipped.length, read)
    skipped.push(...reconciliation.statuses.flatMap(s => s.missing))
  }
  if (!rows.length || rows.length + skipped.length !== summary.total) throw new SourceError('LYAPI 議案全屆總數不符')
  if (skipped.length > isolatedLimit) throw new SourceError('LYAPI 有 ' + skipped.length + ' 筆議案欄位不完整或案號重複，例如 ' + skipped[0])
  return {at: new Date().toISOString(), rows, ...(skipped.length && {skipped}), ...(reconciliation && {reconciliation})}
}

// 類別聚合會漏掉 null。只有總數有差額才用獨立的狀態聚合對帳，不能把差額直接當成隔離筆數。
async function reconcileCategories(total, received, skipped, read) {
  const fail = () => {throw new SourceError('LYAPI 議案類別對帳不符或超過安全上限')}
  const gap = total - received.length
  if (!Number.isSafeInteger(total) || gap <= 0 || gap + skipped > isolatedLimit) fail()
  const known = new Map()
  const counts = new Map()
  for (const b of received) {
    const id = b.議案編號, status = b.議案狀態
    if (!validId(id) || known.has(id) || b.屆 !== 11 ||
        typeof b.議案類別 !== 'string' || !b.議案類別.trim() ||
        typeof status !== 'string' || !status.trim()) fail()
    known.set(id, b)
    counts.set(status, (counts.get(status) || 0) + 1)
  }
  const summary = await read({}, 1, '議案狀態')
  const buckets = summary.aggs?.[0]?.buckets
  if (summary.total !== total || !Array.isArray(buckets) || !buckets.length) fail()
  const statuses = [], seen = new Set()
  let sum = 0, budget = 0, missingCount = 0
  for (const b of buckets) {
    const status = b.議案狀態, count = b.count
    if (typeof status !== 'string' || !status.trim() || seen.has(status) ||
        !Number.isSafeInteger(count) || count <= 0) fail()
    seen.add(status)
    const categorized = counts.get(status) || 0
    if (count < categorized) fail()
    sum += count
    if (count > categorized) {
      missingCount += count - categorized
      budget += count
    }
    statuses.push({status, total:count, categorized, missing:[]})
  }
  // 最多 10 個差額狀態、額外 10,000 列，不分頁或遞迴探查。來源變動則留待下一輪。
  if (sum !== total || [...counts.keys()].some(s => !seen.has(s)) || missingCount !== gap || budget > 10000) fail()
  const pending = new Map(statuses.filter(s => s.total > s.categorized).map(s => [s.status, s]))
  // 同欄位多值合併成一次查詢：聚合加明細最多兩次，含既有重試最多四次。
  const data = await read({議案狀態:[...pending.keys()]}, budget)
  if (data.total !== budget || !Array.isArray(data.bills) || data.bills.length !== budget) fail()
  const ids = new Set(), matched = new Map()
  let found = 0
  for (const b of data.bills) {
    const id = b.議案編號, group = pending.get(b.議案狀態)
    if (!validId(id) || ids.has(id) || b.屆 !== 11 || !group) fail()
    ids.add(id)
    const prior = known.get(id)
    if (prior) {
      if (prior.議案狀態 !== b.議案狀態 || prior.議案類別 !== b.議案類別) fail()
      matched.set(group.status, (matched.get(group.status) || 0) + 1)
    } else {
      if (b.議案類別 !== null) fail()
      found++
      group.missing.push(id)
    }
  }
  // 唯一案號與原狀態相符，且逐組命中原有全數案號，不能讓不同狀態互抵差額。
  for (const group of pending.values())
    if ((matched.get(group.status) || 0) !== group.categorized || group.missing.length !== group.total - group.categorized) fail()
  if (found !== gap) fail()
  return {total, categorized:received.length, statuses}
}
