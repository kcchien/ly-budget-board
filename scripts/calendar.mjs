import {readJSON,readText,SourceError,isolatedLimit} from './source.mjs'

// 資料集 42 每列有開會日期。會議編號可能跨日，前八碼也不一定是開會日。
const calendarUrl = 'https://data.ly.gov.tw/odw/ID42Action.action?term=11&sessionPeriod=&sessionTimes=&meetingTimes=&coChairman=&attendLegislator=&fileType=json'
const forecastUrl = 'https://www.ly.gov.tw/Pages/MeetingList.aspx?nodeid=135'
const sittingUrl = (id,day) => 'https://ppg.ly.gov.tw/ppg/sittings/'+id+'/details?meetingDate='+encodeURIComponent(day)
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
  if (!Array.isArray(dataList) || (dataList.length && !dataList.some(r => r.term === '11' && calendarDate(r.meetingDateDesc)))) throw new SourceError('立法院資料集 42 會議資訊格式異常')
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
    const url = id ? sittingUrl(id, row.meetingDateDesc.slice(0, 9)) : forecastUrl
    const key = JSON.stringify([date, id || [unit, room, row.meetingName, row.meetingDateDesc]])
    entries.set(key, {date, unit, title, room, url, time:row.meetingDateDesc.slice(9).trim(), content:days.get(id)?.size>1?'':((row.meetingContent||'')+(row.meetingContent2||'')).trim()})
  }
  const meetings = [...entries.values()].sort((a,b) => a.date.localeCompare(b.date))
  return {at: now.toISOString(), rows:dataList.length, meetings}
}

export const committees = ['內政','外交及國防','經濟','財政','教育及文化','交通','司法及法制','社會福利及衛生環境'].map(s=>s+'委員會')
const compact = s => s.replace(/\s|&nbsp;/g,'').replaceAll('&amp;','&')
const budget = /116年度(?:中央政府)?總預算/
// 場次沒有編號時改用時段辨識。
const key = m => m.date+'|'+m.unit+'|'+(m.url.match(/\/sittings\/(\d+)\//)?.[1] || m.time)

// LYAPI 提供逐日編號。固定組出立法院網址，不從來源文字取任意網址發出請求。
// 有一場查不到或對不上，只把原因寫進那一場的 pending，內容照 LYAPI 列出，不影響其他場次。
async function checkSitting(m, request) {
  const {日期:date,會議單位:unit,會議編號:id,會議事由:content,會議名稱:name,會議地點:room,委員會召集委員:chair} = m
  const [day='',time=''] = (m.會議時間區間 || '').split(/\s+/)
  const complete = /^\d+$/.test(id) && content?.trim() && name && calendarDate(m.會議時間區間)===date
  const sitting = describeSitting({date,unit,content:content || '',name:name || '',room,time,chair,
    url:/^\d+$/.test(id) && day ? sittingUrl(id,day) : forecastUrl})
  if (!complete) return {...sitting,pending:'LYAPI 缺少會議編號、日期或議程'}
  let html
  try {
    html = await readText(request,sitting.url,'立法院議事網')
  } catch (error) {
    return {...sitting,pending:error.message}
  }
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
    return {...sitting,pending:'立法院議事網與 LYAPI 的會議資料不符'}
  const video=html.match(/href=["'](https:\/\/ivod\.ly\.gov\.tw\/Demand\/Meetvod\?Meet=\d+)["']/)?.[1] || null
  return {...sitting,video}
}

function describeSitting({date,unit,content,name,room,time,chair,url}) {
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
  return {date,unit,title:titleText,content,video:null,room:room||'',url,time,chair:chair?.replace(/委員$/,'')||'',budget:isBudget}
}

// 計算列出與核對的場次，沒有預算議程的週次也可以正常更新。
export function validateSchedule(schedule, meetings) {
  const {coverage,committees:byUnit} = schedule
  const seen = meetings.filter(m=>committees.includes(m.unit))
  const keys = new Set(seen.map(key))
  if (!coverage || !coverage.sourceRows || keys.size!==seen.length ||
      schedule.meetings.length!==seen.length || schedule.meetings.some((m,i)=>
        key(m)!==key(seen[i]) || m.budget!==seen[i].budget || m.date<coverage.from || m.date>coverage.to) ||
      keys.size!==coverage.expected || coverage.verified!==seen.filter(m=>!m.pending).length ||
      committees.some(unit=>{
        const rows=seen.filter(m=>m.unit===unit && m.budget)
        const c=byUnit[unit]
        return !c || c.count!==rows.length || (c.next?.url||null)!==(rows[0]?.url||null)
      })) throw new SourceError('委員會排審涵蓋檢查失敗')
  return [...keys]
}

export async function verifiedCalendar(request=fetch, now=new Date()) {
  const base=await collectCalendar(request,now)
  if (!base.rows) throw new SourceError('立法院資料集 42 沒有任何會議')
  const from=taipei.format(now), to=taipei.format(new Date(+now+6*86400000))
  const q=new URLSearchParams({屆:11,會期:6,limit:1000,output_fields:'會議資料'})
  const {total,meets}=await readJSON(request,'https://v2.ly.govapi.tw/meets?'+q,'LYAPI 委員會會議')
  if (!total || total!==meets?.length) throw new SourceError('LYAPI 委員會會議筆數不符')
  const rows=meets.flatMap(m=>m.會議資料||[]).filter(m=>committees.includes(m.會議單位))
  const undated=rows.filter(m=>!m.日期).length
  if (committees.some(unit=>!rows.some(m=>m.會議單位===unit)) || undated>isolatedLimit)
    throw new SourceError('LYAPI 委員會會期資料不完整')
  const upcoming=rows.filter(m=>m.日期>=from && m.日期<=to)
  const checked=new Map()
  // 同一場重複列出時只留一筆，優先採用核對相符的。
  const add=m=>{if (!checked.has(key(m)) || checked.get(key(m)).pending) checked.set(key(m),m)}
  for (let i=0;i<upcoming.length;i+=3)
    for (const m of await Promise.all(upcoming.slice(i,i+3).map(m=>checkSitting(m,request)))) add(m)
  const original=base.meetings.filter(m=>committees.includes(m.unit))
  for (const m of original) if (!checked.has(key(m)))
    checked.set(key(m),{...m,video:null,chair:'',budget:budget.test(compact(m.content)),pending:'只有立法院資料集 42 列出，LYAPI 還沒有'})
  const meetings=base.meetings.filter(m=>!committees.includes(m.unit)).concat([...checked.values()])
    .sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||''))
  const byUnit={}
  for (const unit of committees) {
    const hits=meetings.filter(m=>m.unit===unit && m.budget)
    byUnit[unit]={next:hits[0]||null,count:hits.length}
  }
  const verified=[...checked.values()].filter(m=>!m.pending).length
  const coverage={from,to,sourceRows:total,expected:checked.size,verified,undated,dataset42:original.length}
  const schedule={ok:true,updatedAt:base.at,source:'LYAPI meets + ppg.ly.gov.tw + data.ly.gov.tw 42',coverage,committees:byUnit,meetings:meetings.filter(m=>committees.includes(m.unit))}
  validateSchedule(schedule,meetings)
  return {...base,meetings,schedule}
}
