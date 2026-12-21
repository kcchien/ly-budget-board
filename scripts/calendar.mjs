import {readJSON,readText} from './source.mjs'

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
  const {dataList} = await readJSON(request, calendarUrl, '立法院會議預報（資料集 42）')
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
    entries.set(key, {date, unit, title, room, url, time:row.meetingDateDesc.slice(9).trim(), content:days.get(id)?.size>1?'':((row.meetingContent||'')+(row.meetingContent2||'')).trim()})
  }
  const meetings = [...entries.values()].sort((a,b) => a.date.localeCompare(b.date))
  return {at: now.toISOString(), rows:dataList.length, meetings}
}

export const committees = ['內政','外交及國防','經濟','財政','教育及文化','交通','司法及法制','社會福利及衛生環境'].map(s=>s+'委員會')
const compact = s => s.replace(/\s|&nbsp;/g,'').replaceAll('&amp;','&')
const budget = /116年度(?:中央政府)?總預算/
const key = m => m.date+'|'+m.unit+'|'+m.url.split('/')[5]

// LYAPI 提供逐日編號。固定組出立法院網址，不從來源文字取任意網址發出請求。
async function checkSitting(m, request) {
  const {日期:date,會議單位:unit,會議編號:id,會議事由:content,會議名稱:name,會議地點:room,委員會召集委員:chair} = m
  if (!/^\d+$/.test(id) || !content?.trim() || !name || calendarDate(m.會議時間區間)!==date)
    throw Error('委員會議程缺少編號、日期或內容')
  const [day,time] = m.會議時間區間.split(/\s+/)
  const url = 'https://ppg.ly.gov.tw/ppg/sittings/'+id+'/details?meetingDate='+encodeURIComponent(day)
  const html = await readText(request,url,'立法院議事暨公報資訊網')
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1]
  const body = html.match(/<span class="card-title [^"]*lh-base[^"]*">([\s\S]*?)<\/span>/)?.[1]
  const clean = compact(html.replace(/<[^>]*>/g,''))
  const [year,month,d] = day.split('/')
  // 考察與公聽會可能只列標題。普通會議必須另外核對完整議程，不能只比關鍵字。
  if (!title || compact(title)!==compact(name) || (!title.includes(unit) && !name.startsWith('考察')) ||
      !new RegExp(year+'年0?'+Number(month)+'月0?'+Number(d)+'日').test(clean) ||
      !time || !clean.includes(time) || (room && !clean.includes(compact(room))) ||
      (chair && !clean.includes('召集人：'+compact(chair))) ||
      compact((body?.trim() || title).replace(/<[^>]*>/g,''))!==compact(content))
    throw Error('議事網與 LYAPI 的會議資料不符 '+id)
  const isBudget = budget.test(compact(content))
  // 同場可能先處理舊年度解凍，再審新預算。預算預報從指定年度開始摘錄。
  let titleText=calendarTitle({meetingName:name,meetingContent:content},false)
  if (isBudget) {
    const text=compact(content)
    const item=text.slice(text.search(budget)).replace(budget,'116年度中央政府總預算')
    titleText=calendarTitle({meetingContent:item},false)
    if (text.includes('僅詢答') && /[（(]處理[）)]/.test(text))
      titleText='部分只問答，部分處理提案。'+titleText
    // 混合議程只在原文同時符合機關、年度及處理方式時套用白話摘要。
    if (/116年度中央政府總預算案[^。]*臺灣金融控股[^。]*。（僅詢答）/.test(text) &&
        /116年度中央政府總預算案：（處理）[（(]一[）)]財政部關務署及所屬、國有財產署/.test(text))
      titleText='116年度中央政府總預算案：臺灣金控等只問答，關務署、國產署等處理提案。'
    if (text.includes('116年度中央政府總預算案關於行政院部分') &&
        text.includes('116年度中央政府總預算案關於原住民族委員會、原住民族文化發展中心部分'))
      titleText='116年度中央政府總預算案：續審行政院、原民會與原住民族文化發展中心等預算。'
    if (/116年度中央政府總預算案關於公平交易委員會[^。]*。二、116年度中央政府總預算案關於經濟部/.test(text))
      titleText='116年度中央政府總預算案：續審公平會、經濟部等預算。'
  }
  const video=html.match(/href=["'](https:\/\/ivod\.ly\.gov\.tw\/Demand\/Meetvod\?Meet=\d+)["']/)?.[1] || null
  return {date,unit,title:titleText,content,video,room:room||'',url,time,chair:chair?.replace(/委員$/,'')||'',budget:isBudget}
}

// 計算應核對的場次，沒有預算議程的週次也可以正常更新。
export function validateSchedule(schedule, meetings, previous=[]) {
  const {coverage,committees:byUnit} = schedule
  const seen = meetings.filter(m=>committees.includes(m.unit))
  const keys = new Set(seen.map(key))
  if (!coverage || !coverage.sourceRows || keys.size!==seen.length ||
      schedule.meetings.length!==seen.length || schedule.meetings.some((m,i)=>
        key(m)!==key(seen[i]) || m.budget!==seen[i].budget || m.date<coverage.from || m.date>coverage.to) ||
      keys.size!==coverage.expected || coverage.verified!==keys.size ||
      previous.some(k=>k.slice(0,10)>=coverage.from && !keys.has(k)) ||
      committees.some(unit=>{
        const rows=seen.filter(m=>m.unit===unit && m.budget)
        const c=byUnit[unit]
        return !c || c.count!==rows.length || (c.next?.url||null)!==(rows[0]?.url||null)
      })) throw Error('委員會排審涵蓋檢查失敗')
  return [...keys]
}

export async function verifiedCalendar(request=fetch, now=new Date()) {
  const base=await collectCalendar(request,now)
  if (!base.rows) throw Error('立法院會議資料全空')
  const from=taipei.format(now), to=taipei.format(new Date(+now+6*86400000))
  const q=new URLSearchParams({屆:11,會期:6,limit:1000,output_fields:'會議資料'})
  const {total,meets}=await readJSON(request,'https://v2.ly.govapi.tw/meets?'+q,'LYAPI 委員會會議')
  if (!total || total!==meets?.length) throw Error('LYAPI 會議筆數不符')
  const rows=meets.flatMap(m=>m.會議資料||[]).filter(m=>committees.includes(m.會議單位))
  if (committees.some(unit=>!rows.some(m=>m.會議單位===unit)) || rows.some(m=>!m.日期))
    throw Error('LYAPI 委員會會期資料不完整')
  const upcoming=rows.filter(m=>m.日期>=from && m.日期<=to)
  const checked=[]
  for (let i=0;i<upcoming.length;i+=3)
    checked.push(...await Promise.all(upcoming.slice(i,i+3).map(m=>checkSitting(m,request))))
  const confirmed=new Set(checked.map(key))
  const original=base.meetings.filter(m=>committees.includes(m.unit))
  if (original.some(m=>!confirmed.has(key(m)))) throw Error('資料集 42 有尚未核對的委員會議程')
  const meetings=base.meetings.filter(m=>!committees.includes(m.unit)).concat(checked)
    .sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||''))
  const byUnit={}
  for (const unit of committees) {
    const hits=meetings.filter(m=>m.unit===unit && m.budget)
    byUnit[unit]={next:hits[0]||null,count:hits.length}
  }
  const coverage={from,to,sourceRows:total,expected:upcoming.length,verified:confirmed.size,dataset42:original.length}
  const schedule={ok:true,updatedAt:base.at,source:'LYAPI meets + ppg.ly.gov.tw + data.ly.gov.tw 42',coverage,committees:byUnit,meetings:meetings.filter(m=>committees.includes(m.unit))}
  validateSchedule(schedule,meetings)
  return {...base,meetings,schedule}
}
