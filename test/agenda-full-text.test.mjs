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
test('開頭不符、頁面讀不到仍由原本的核對標成待核對',async()=>{
  const reason=async source=>(await run(source)).schedule.meetings[0].pending
  assert.match(await reason({page:'二'+full(1000).slice(1)}),/會議資料不符/)
  assert.match(await reason({pageStatus:404}),/無法讀取（HTTP 404）/)
  assert.match(await reason({content:full(1000).slice(0,999)}),/會議資料不符/,'999 字不補全')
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
test('排程更新：補不到全文、讀不到頁面或內容不符時，議案照常更新，只有那一場待核對',async t=>{
  const {upstream,map,run}=sandbox(t)
  await run(0)
  await run(2)
  const bad=[
    {content:full(1000).slice(0,1000),page:'二'+full(1000).slice(1),reason:/會議資料不符/},
    {content:full(1000).slice(0,1000),page:full(1000),pageStatus:404,reason:/無法讀取（HTTP 404）/},
    {content:'短議程。',page:'另一份議程。',reason:/會議資料不符/},
  ]
  for (const [i,{reason,...source}] of bad.entries()) {
    Object.assign(upstream,{pageStatus:200},source)
    const state=await run(180*(i+1))
    assert.equal(state.failure,undefined)
    assert.equal(state.current.at,new Date(+now+180*(i+1)*60000).toISOString())
    assert.match(state.current.review.join(),reason)
    assert.match(snapshot(map,state,'brief').meetings.find(m=>m.unit===committees[0]).pending,reason)
    await run(180*(i+1)+2)
  }
})
test('排程更新：查詢額度或時間在逐場核對時用完，議案、立法院資料與新聞已經取得，照常發布',async t=>{
  const {upstream,run}=sandbox(t)
  const read=globalThis.fetch
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if (upstream.pages) throw Error('Too many subrequests.')
    return read(url,options)
  })
  upstream.pageStatus=503
  const state=await run(0)
  assert.equal(state.failure,undefined)
  assert.equal(state.current.news,1)
  assert.match(state.current.review.join(),/待核對，立法院議事網 重試後仍無法讀取/)
})
