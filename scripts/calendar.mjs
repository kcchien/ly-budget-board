// 資料集 42 每列有開會日期。會議編號可能跨日，前八碼也不一定是開會日。
const calendarUrl = 'https://data.ly.gov.tw/odw/ID42Action.action?term=11&sessionPeriod=&sessionTimes=&meetingTimes=&coChairman=&attendLegislator=&fileType=json'
const taipei = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Taipei'})

function calendarDate(desc) {
  const m = /^(\d{3})\/(\d{2})\/(\d{2})(?:\s|$)/.exec(desc || '')
  if (!m) return
  const iso = (Number(m[1]) + 1911) + '-' + m[2] + '-' + m[3]
  return Number.isFinite(Date.parse(iso)) && new Date(iso).toISOString().startsWith(iso) ? iso : null
}

function calendarTitle(row, shared) {
  const name = (row.meetingName || '').trim()
  // 例如 115/12/18 和 12/22 院會列出完全相同的議程，不能據此推斷某案的討論日。
  const content = shared ? '' : ((row.meetingContent || '') + (row.meetingContent2 || '')).trim()
  const text = (content || name || '查看會議預報')
    .replace(/\s+/g, ' ').replace(/^一、/, '')
    .replace(/^立法院第\d+屆第\d+會期[^「]+舉行(?=「)/, '')
    .replace(/【[^】]*一次會】$/, '')
  const split = text.indexOf('二、')
  if (split > 1 && split < 60) return text.slice(0, split).replace(/。$/, '') + '等議程'
  return text.length <= 64 ? text : text.slice(0, 63) + '…'
}

export async function collectCalendar(request = fetch, now = new Date()) {
  const response = await request(calendarUrl, {signal: AbortSignal.timeout(12000)})
  if (!response.ok) throw Error('立法院會議資訊 ' + response.status)
  const {dataList} = await response.json()
  if (!Array.isArray(dataList) || (dataList.length && !dataList.some(r => r.term === '11' && calendarDate(r.meetingDateDesc)))) throw Error('立法院會議資訊格式異常')
  const first = taipei.format(now)
  const last = taipei.format(new Date(now.getTime() + 6 * 86400000))
  const days = new Map()
  for (const row of dataList) {
    const date = calendarDate(row.meetingDateDesc)
    if (!date || row.term !== '11' || !row.meetingNo) continue
    if (!days.has(row.meetingNo)) days.set(row.meetingNo, new Set())
    days.get(row.meetingNo).add(date)
  }
  const entries = new Map()
  for (const row of dataList) {
    const date = calendarDate(row.meetingDateDesc)
    const unit = row.meetingUnit?.trim()
    if (!date || date < first || date > last || !unit || row.term !== '11') continue
    const id = /^\d+$/.test(row.meetingNo) ? row.meetingNo : null
    const room = row.meetingRoom?.trim() || ''
    const title = calendarTitle(row, days.get(id)?.size > 1)
    const url = id
      ? 'https://ppg.ly.gov.tw/ppg/sittings/' + id + '/details?meetingDate=' + encodeURIComponent(row.meetingDateDesc.slice(0, 9))
      : 'https://www.ly.gov.tw/Pages/MeetingList.aspx?nodeid=135'
    const key = JSON.stringify([date, id || [unit, room, row.meetingName, row.meetingDateDesc]])
    entries.set(key, {date, unit, title, room, url})
  }
  const meetings = [...entries.values()].sort((a,b) => a.date.localeCompare(b.date))
  return {at: now.toISOString(), rows:dataList.length, meetings}
}
