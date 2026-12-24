import test from 'node:test'
import assert from 'node:assert/strict'
import {committees,verifiedCalendar} from '../scripts/calendar.mjs'
import {fullAgendaRequest} from '../scripts/agenda-full-text.mjs'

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
