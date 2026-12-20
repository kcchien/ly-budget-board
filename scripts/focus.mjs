import {reviewedDecision} from '../public/decisions.js'

const days = (a,b) => (Date.parse(a)-Date.parse(b))/86400000
const compact = s => s.normalize('NFKC').replace(/\s/g,'')
const dailyLife = /現金|補貼|補助|給付|健保|保險(?!局|署)|薪資|工資|租金|退休|年金|托育|學費|學校|長照|醫療|就業|社會救助|交通|飲用水|水庫|電價|稅率|房貸|育兒|食安|食品安全|防災|災害|詐欺|詐騙/

function describe(a) {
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
    const known = reviewedDecision(a,asOf)
    if (known ? !inWeek(known.decision.date) : !inWeek(a.date) && !(a.date>today && days(a.date,today)<7)) continue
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
    const decision=info.decision
    if (!decision && !recent.length && !planned.length) continue
    const current=recent[0] || planned[0] || rows[0]
    const date=decision?.date || current.date
    const future=date>today
    const stage=decision?.result || (future?'預排':current.status)
    const atStage=decision ? 1 : future ? planned.length : recent.filter(a=>a.status===stage).length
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
    const entries = [...recent,...planned].slice(0,3).map(({id,title,type,org,date,status})=>
      ({id,title:title.length>82?title.slice(0,82)+'…':title,type,org,date,status}))
    events.push({id,ids,label:info.label,tags:info.tags,entries,date,stage,atStage,future,life,
      question:decision ? info.question : future?'接下來要看哪場會議？':'這筆紀錄代表什麼？',
      ...(decision?{decision,answer:info.answer,next:info.next,budget:info.budget,report:info.report}:{}),
      points,score:points.reduce((n,x)=>n+x,0),articles:matches,outlets,lastTwo})
  }
  events.sort((a,b)=>b.score-a.score || b.points[1]-a.points[1] || b.points[0]-a.points[0] || a.id.localeCompare(b.id))
  return {at:agenda.at,count:events.length,rows:events.reduce((n,e)=>n+e.ids.length,0),events:events.slice(0,20),sources:news?.sources||[],asOf,day:today}
}
