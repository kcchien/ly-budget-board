export const site = 'https://ly-budget-board.pages.dev'
export const committees = ['內政','外交及國防','經濟','財政','教育及文化','交通','司法及法制','社會福利及衛生環境'].map(s=>s+'委員會')
const description = '第 11 屆議案、預算刪凍相關報告與委員會審查進度。每案只保留最新紀錄，最多 200 則；不是完整變更歷史。日期為來源進度日（台灣時間），不代表本站發現時間。'

// XML 1.0 不接受控制字元與未配對代理字元；所有來源文字只當資料。
export const xml = value => String(value ?? '').replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]))
function progressDate(value) {
  if (typeof value!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const ms=Date.parse(value+'T00:00:00+08:00')
  return Number.isFinite(ms) && new Date(ms+8*3600000).toISOString().slice(0,10)===value ? ms : null
}

// 每個分類各存一份 XML，讀者請求不再解析全屆資料。保留既有預算與委員會交集。
export const rssVariants=[{key:'rss-all',query:''},{key:'rss-budget',kind:'budget',query:'kind=budget'},
  ...committees.flatMap((committee,i)=>[
    {key:'rss-committee-'+i,committee,query:new URLSearchParams({committee}).toString()},
    {key:'rss-budget-committee-'+i,committee,kind:'budget',query:new URLSearchParams({kind:'budget',committee}).toString()},
  ])]

function prepare(data,now) {
  if (!Array.isArray(data?.rows)) throw Error('議案資料不完整')
  const unique=new Map()
  for (const row of data.rows) {
    const time=progressDate(row?.date)
    if (!row || !/^\d{15}$/.test(row.id) || typeof row.title!=='string' || !row.title.trim() || typeof row.status!=='string' || !row.status.trim() || time===null || time>now) continue
    const units=Array.isArray(row.units)?row.units.filter(s=>typeof s==='string'):[]
    // 同案同日同狀態是同一筆事件，擷取時間與摘要修字不另發新 GUID。
    const guid='urn:ly-budget-board:progress:'+row.id+':'+row.date+':'+encodeURIComponent(row.status)
    unique.set(guid,{time,guid,row,units})
  }
  return [...unique.values()].sort((a,b)=>b.time-a.time || (a.guid<b.guid?-1:a.guid>b.guid?1:0))
}

export function makeRSS(data,options={}) {
  return renderRSS(prepare(data,options.now ?? Date.now()),options)
}

export function makeRSSBundle(data,now=Date.now()) {
  const prepared=prepare(data,now)
  return Object.fromEntries(rssVariants.map(v=>[v.key,renderRSS(prepared,v)]))
}

function renderRSS(prepared,{kind='',committee=''}={}) {
  if (!['','budget'].includes(kind) || (committee && !committees.includes(committee))) throw Error('不支援的訂閱分類')
  const query=new URLSearchParams()
  if (kind) query.set('kind',kind)
  if (committee) query.set('committee',committee)
  const self=site+'/rss.xml'+(query.size?'?'+query:'')
  const rows=prepared.filter(({row,units})=>(kind!=='budget' || String(row.type ?? '').includes('算')) &&
    (!committee || units.includes(committee) || row.latest===committee)).slice(0,200)
  // 先取最新紀錄，避免為全屆數萬筆議案建立不會送出的 XML。
  const items=rows.map(({row,units,time,guid})=>{
    const categories=[row.type,...units].filter(s=>typeof s==='string' && s)
    const summary=`${row.date} 的最新紀錄：${row.status}。${row.org?'提案單位或委員：'+row.org+'。':''}${units.length?'審查分工：'+units.join('、')+'。':''}${row.latest?'最新紀錄單位：'+row.latest+'。':''}排入議程或交付審查不等於通過；預算相關報告也不等於已刪除、凍結或解凍。請點開案號核對流程與原文。`
    return `<item><title>${xml(row.status+'｜'+row.title)}</title><link>${xml(site+'/#agenda/'+row.id)}</link><guid isPermaLink="false">${xml(guid)}</guid><pubDate>${new Date(time).toUTCString()}</pubDate><description>${xml(xml(summary))}</description>${categories.map(c=>'<category>'+xml(c)+'</category>').join('')}</item>`
  }).join('')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${xml('國會進行式｜'+(committee || (kind==='budget'?'預算進度':'全站進度')))}</title><link>${site}/#agenda</link><description>${xml(description)}</description><language>zh-TW</language><atom:link href="${xml(self)}" rel="self" type="application/rss+xml"/>${rows.length?'<lastBuildDate>'+new Date(rows[0].time).toUTCString()+'</lastBuildDate>':''}${items}</channel></rss>`
}
