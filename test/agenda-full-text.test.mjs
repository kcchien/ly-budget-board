import test from 'node:test'
import assert from 'node:assert/strict'
import {committees,verifiedCalendar} from '../scripts/calendar.mjs'
import {fullAgendaRequest} from '../scripts/agenda-full-text.mjs'
import {tick} from '../worker/cron.js'

const now=new Date('2026-12-25T00:00:00Z'), tail='116年度中央政府總預算案。'
const full=length=>'一、審查條例。'.padEnd(length,'案')+tail
async function run({content=full(1000).slice(0,1000), page=full(1000), pageStatus=200}={}) {
  const meeting={會議單位:committees[0],會議名稱:'立法院內政委員會',會議事由:content,日期:'2026-12-31',
    會議時間區間:'115/12/31 09:00-12:00',會議編號:'2026122324',委員會召集委員:'廖先翔委員'}
  const meets=committees.map(會議單位=>({會議資料:[{會議單位,日期:'2026-11-12'}]}))
  meets[0].會議資料.push(meeting)
  let pages=0
  const source=async url=>{
    const host=new URL(url).hostname
    if (host==='data.ly.gov.tw') return Response.json({dataList:[{term:'11',meetingUnit:'院會',meetingDateDesc:'115/12/25 09:00',meetingName:'院會'}]})
    if (host==='v2.ly.govapi.tw') return Response.json({total:8,meets})
    pages++
    return new Response('<title>立法院內政委員會</title>115年12月31日 09:00-12:00【召集人：廖先翔委員】'+
      '<span class="card-title fs-6 lh-base mb-3">'+page.replace('。','。<br>\n')+'</span>',{status:pageStatus})
  }
  const result=await verifiedCalendar(fullAgendaRequest(source,now),now)
  return {...result,pages}
}

test('1000 字截斷且開頭相符時補成議事網全文，全文才有的預算也認得',async()=>{
  const {schedule:{meetings},pages}=await run()
  assert.ok(meetings[0].content.endsWith(tail))
  assert.equal(meetings[0].budget,true)
  assert.equal(pages,2)
})
test('開頭不符、頁面讀不到仍由原本的核對擋下',async()=>{
  await assert.rejects(run({page:'二'+full(1000).slice(1)}),/會議資料不符 2026122324/)
  await assert.rejects(run({pageStatus:404}),/無法讀取/)
})
test('999 字不補全',async()=>{
  await assert.rejects(run({content:full(1000).slice(0,999)}),/會議資料不符/)
})

// 排程的整條更新流程：所有來源都是假資料，KV 用記憶體。
const bills=['301110233820000','301110158310000','301110233830000','301110065670000','301110155750000',
  '301110043590000','301110160280000','301110156750000','301110173820000','301110216360000']
const meeting=content=>({會議單位:committees[0],會議名稱:'立法院內政委員會',會議事由:content,日期:'2026-12-31',
  會議時間區間:'115/12/31 09:00-12:00',會議編號:'2026122324',委員會召集委員:'廖先翔委員'})
function sandbox(t) {
  const upstream={content:'短議程。'+tail, page:'短議程。'+tail, pageStatus:200, pages:0}
  t.mock.method(globalThis,'fetch',async input=>{
    const url=new URL(input), q=url.searchParams
    if (url.hostname==='ppg.ly.gov.tw') {
      upstream.pages++
      return new Response('<title>立法院內政委員會</title>115年12月31日 09:00-12:00【召集人：廖先翔委員】'+
        '<span class="card-title fs-6 lh-base mb-3">'+upstream.page+'</span>',{status:upstream.pageStatus})
    }
    if (url.pathname==='/bills') {
      if (q.has('agg')) return Response.json({total:10,aggs:[{buckets:[{議案類別:'中央政府總預算案',count:10}]}]})
      return Response.json({total:10,bills:bills.map(議案編號=>({議案編號,屆:11,議案名稱:'116年度中央政府總預算案',議案類別:'中央政府總預算案',
        議案狀態:'交付審查','提案單位/提案委員':'行政院'}))})
    }
    if (url.pathname==='/meets') {
      if (!q.has('會期')) return Response.json({total:1,meets:[{}]})
      const meets=committees.map(會議單位=>({會議資料:[{會議單位,日期:'2026-11-12'}]}))
      meets[0].會議資料.push(meeting(upstream.content))
      return Response.json({total:8,meets})
    }
    if (url.hostname==='data.ly.gov.tw') {
      const sessionPeriod=q.get('sessionPeriod')||'06'
      if (url.pathname.includes('ID42')) return Response.json({dataList:[{term:'11',sessionPeriod,
        meetingUnit:'院會',meetingDateDesc:'115/12/25 09:00',meetingName:'院會'}]})
      return Response.json({dataList:bills.map(billNo=>({term:'11',sessionPeriod,billNo,billName:'預算',billStatus:'交付審查'}))})
    }
    return new Response('<rss><item><title>立院新聞</title><link>https://www.cna.com.tw/news/aipl/202612250001.aspx</link>'+
      '<pubDate>Thu, 24 Dec 2026 12:00:00 GMT</pubDate></item></rss>')
  })
  t.mock.method(console,'error',()=>{})
  const map=new Map()
  const env={SUBS:{get:async(k,mode)=>mode==='json'?JSON.parse(map.get(k)||'null'):map.get(k),
    put:async(k,v)=>map.set(k,v),delete:async k=>map.delete(k),list:async()=>({keys:[]})}}
  const run=minutes=>tick(env,{scheduledTime:+now+minutes*60000,cron:'*/2 * * * *'},undefined,
    async()=>{},async()=>{})
  return {upstream,map,run}
}
const snapshot=(map,state,name)=>JSON.parse(map.get('snapshot:'+state.current.id+':'+name))

test('排程更新：事由沒截斷時每場只讀一次議事網',async t=>{
  const {upstream,run}=sandbox(t)
  const state=await run(0)
  assert.equal(state.failure,undefined)
  assert.ok(state.current)
  assert.equal(upstream.pages,1)
})
test('排程更新：事由截在 1000 字時補成全文後發布',async t=>{
  const {upstream,map,run}=sandbox(t)
  upstream.content=full(1000).slice(0,1000)
  upstream.page=full(1000)
  const state=await run(0)
  assert.equal(state.failure,undefined)
  assert.equal(snapshot(map,state,'status').schedule.meetings[0].content,full(1000))
  assert.equal(upstream.pages,2)
})
test('排程更新：補不到全文或內容不符時保留舊快照',async t=>{
  const {upstream,map,run}=sandbox(t)
  await run(0)
  const good=await run(2)
  assert.ok(good.current.verified)
  const kept=new Map(map)
  const bad=[
    {content:full(1000).slice(0,1000),page:'二'+full(1000).slice(1),error:/來源或完整性檢查/},
    {content:full(1000).slice(0,1000),page:full(1000),pageStatus:404,error:/無法讀取/},
    {content:'短議程。',page:'另一份議程。',error:/來源或完整性檢查/},
  ]
  for (const [i,{error,...source}] of bad.entries()) {
    Object.assign(upstream,{pageStatus:200},source)
    const state=await run(180+i*20)
    assert.match(state.failure,error)
    assert.deepEqual(state.current,good.current)
  }
  for (const [key,value] of kept) if (key.startsWith('snapshot:')) assert.equal(map.get(key),value)
  assert.equal([...map.keys()].length,kept.size)
})
