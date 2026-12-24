import {committees} from './calendar.mjs'
import {readText} from './source.mjs'

// LYAPI 的會議事由最多回 1000 字，和議事網全文比對一定不符，核對前先補全。
// 部署快照與排程都在呼叫端包一層 request，calendar.mjs 的逐字核對不變。
const taipei = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Taipei'})
const compact = s => s.replace(/\s|&nbsp;/g,'').replaceAll('&amp;','&')

async function fill(m, request) {
  try {
    const url='https://ppg.ly.gov.tw/ppg/sittings/'+m.會議編號+'/details?meetingDate='+encodeURIComponent(m.會議時間區間.split(/\s+/)[0])
    const html=await readText(request,url,'立法院議事暨公報資訊網')
    const full=html.match(/<span class="card-title [^"]*lh-base[^"]*">([\s\S]*?)<\/span>/)?.[1].replace(/<[^>]*>/g,'').trim()
    const cut=compact(m.會議事由)
    if (full && compact(full).length>cut.length && compact(full).startsWith(cut)) m.會議事由=full
  } catch {
    // 頁面讀不到就保留截斷內容，讓後面的核對照常擋下。
  }
}

export function fullAgendaRequest(request=fetch, now=new Date()) {
  const from=taipei.format(now), to=taipei.format(new Date(+now+6*86400000))
  return async (url, options) => {
    const response=await request(url,options)
    if (!response.ok || !String(url).startsWith('https://v2.ly.govapi.tw/meets?')) return response
    const data=await response.json()
    const cut=(data.meets || []).flatMap(m=>m.會議資料 || []).filter(m=>committees.includes(m.會議單位) &&
      m.日期>=from && m.日期<=to && m.會議事由?.length===1000 && /^\d+$/.test(m.會議編號) && m.會議時間區間)
    for (const m of cut) await fill(m,request)
    return Response.json(data)
  }
}
