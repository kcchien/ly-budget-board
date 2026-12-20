// 人工對照議案與公報。核對日以後的進展仍要看新紀錄，不從提案文字推斷結果。
const minutes = 'https://ppg.ly.gov.tw/ppg/publications/official-gazettes-draft/11/06/46/04/details'
const records = {
  '212110273310000': {
    label:'普發現金 1 萬元', tags:['普發現金','普發1萬','普發一萬','普發萬元'],
    question:'同意先用這筆錢，就可以領了嗎？', result:'通過先予動支',
    answer:'立法院同意先動用 116 年度總預算中普發現金的經費。這項決議沒有訂出領錢日期，也不代表整份總預算已經三讀。',
    next:'何時、怎麼領，要再看政府的發放公告。', budget:'116-general',
    report:'https://www.cna.com.tw/news/aipl/202612180247.aspx',
  },
  '212110166990000': {
    label:'水庫設置太陽能板', tags:['水庫型光電','水庫光電','水面型光電'],
    question:'在水庫裝太陽能板，立法院決定了什麼？', result:'提案修正通過',
    answer:'院會要求行政院先停發水庫型光電執照，檢討水質安全和環評規定，送立法院審議。這項決議沒有要求拆除既有設施。',
    next:'還要到立法院報告、接受質詢，並取得立法院同意。',
    report:'https://www.cna.com.tw/news/aipl/202612180229.aspx',
  },
  '212110270900000': {
    label:'政府投資曠世智能', tags:['曠世智能'],
    question:'立法院要怎麼查這筆投資？',result:'交黨團協商',
    answer:'有黨團提議成立調查委員會。院會決定先讓各黨團談，還不能據此認定調查委員會已成立或有人違法。',
    next:'留意協商結果及後續院會紀錄。',
    report:'https://www.cna.com.tw/news/aipl/202612180217.aspx',
  },
  '212110270910000': {
    label:'地方選舉與公投的選務', tags:['選務缺失','選務改革'],
    question:'政府會到立法院說明投票作業嗎？',result:'交黨團協商',
    answer:'這份提案希望行政院和中選會到立法院報告並回答問題。院會決定先交由各黨團討論。',
    next:'等協商結果，再看是否安排專案報告。',
  },
}
const days = (a,b) => (Date.parse(a)-Date.parse(b))/86400000
const compact = s => s.normalize('NFKC').replace(/\s/g,'')
const dailyLife = /現金|補貼|補助|給付|健保|保險(?!局|署)|薪資|工資|租金|退休|年金|托育|學費|學校|長照|醫療|就業|社會救助|交通|飲用水|水庫|電價|稅率|房貸|育兒|食安|食品安全|防災|災害|詐欺|詐騙/

function describe(a) {
  const note = records[a.id]
  if (note && a.type==='一般提案' && a.session===6 && note.tags.some(s=>a.title.includes(s)))
    return {...note,decision:{date:'2026-12-18',url:minutes,result:note.result}}
  // 只把同一部法的各版本放一起。多法合提保留獨立的一筆。
  const text = compact(a.title)
  if (a.type==='法律案') {
    const laws = [...new Set(Array.from(text.matchAll(/(?:^|「)([^「」。，]{1,42}?(?:法|條例|通則|律))(?=第|部分|修正|草案|」|$)/g),m=>m[1]))]
    if (laws.length===1) return {label:laws[0],tags:laws,key:'法規/'+laws[0]}
  }
  const name = text.match(/「([^「」]{4,})」/)?.[1] || text.replace(/^函[，,]?(?:為|送)?/,'')
  const label = name.length>30 ? name.slice(0,29)+'…' : name
  return {label:label || a.type,tags:name.length>=4 && name.length<=30?[name]:[],key:a.type+'/'+text}
}

export function makeFocus(agenda,news,today,asOf,interest={}) {
  const groups = new Map()
  const inWeek = d => d && d<=asOf && days(today,d)>=0 && days(today,d)<7
  for (const a of agenda.rows) {
    const known = records[a.id] ? describe(a) : null
    if (!inWeek(a.date) && !(a.date>today && days(a.date,today)<7) && !inWeek(known?.decision?.date)) continue
    const info = known || describe(a)
    const key = info.key || a.id
    if (!groups.has(key)) groups.set(key,{info,rows:[]})
    groups.get(key).rows.push(a)
  }
  const unique = new Map()
  for (const a of news?.articles || []) {
    if (days(today,a.date)>=0 && days(today,a.date)<7) unique.set(a.url || a.name+a.title,a)
  }
  const articles = [...unique.values()].map(a=>[compact(a.title),a])
  const events = []
  for (const {info,rows} of groups.values()) {
    rows.sort((a,b)=>a.id.localeCompare(b.id))
    const ids=rows.map(a=>a.id), id='event-'+ids[0]
    const recent=rows.filter(a=>inWeek(a.date)).sort((a,b)=>b.date.localeCompare(a.date))
    const planned=rows.filter(a=>a.date>today).sort((a,b)=>a.date.localeCompare(b.date))
    const decision=inWeek(info.decision?.date)?info.decision:null
    if (!decision && !recent.length && !planned.length) continue
    const current=recent[0] || planned[0] || rows[0]
    const date=decision?.date || current.date
    const future=date>today
    const stage=decision?.result || (future?'預排':current.status)
    const matches=articles.filter(([title])=>info.tags.some(s=>title.includes(s))).map(([,a])=>a)
    const outlets=new Set(matches.map(a=>a.name)).size
    const lastTwo=matches.filter(a=>days(today,a.date)<2).length
    const life=info.label.match(dailyLife)?.[0]
    const progress=(decision && /通過/.test(stage)) || /^(三讀|照案通過|視同審議通過)/.test(stage) ? 30
      : /審查完畢|協商/.test(stage) ? 18 : /交付審查|二讀/.test(stage) ? 12 : 5
    const points=[
      future ? 8 : 20-days(today,date)*3,
      progress,
      life ? 15 : 0,
      Math.min(25,Math.min(3,outlets)*6+(outlets>=2 && lastTwo>matches.length-lastTwo?7:0)),
      Math.min(10,Math.floor((interest[id]||0)/10)),
    ]
    const entries = (recent.length || planned.length ? [...recent,...planned] : rows).slice(0,3).map(({id,title,type,org,date,status})=>
      ({id,title:title.length>82?title.slice(0,82)+'…':title,type,org,date,status}))
    events.push({id,ids,label:info.label,tags:info.tags,entries,date,stage,future,life,
      question:decision ? info.question : future?'接下來要看哪場會議？':'這筆紀錄代表什麼？',
      ...(decision?{decision,answer:info.answer,next:info.next,budget:info.budget,report:info.report}:{}),
      points,score:points.reduce((n,x)=>n+x,0),articles:matches,outlets,lastTwo})
  }
  events.sort((a,b)=>b.score-a.score || b.points[1]-a.points[1] || b.points[0]-a.points[0] || a.id.localeCompare(b.id))
  return {at:agenda.at,count:events.length,rows:events.reduce((n,e)=>n+e.ids.length,0),events:events.slice(0,20),sources:news?.sources||[],asOf,day:today}
}
