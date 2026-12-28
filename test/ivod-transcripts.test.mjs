import test from 'node:test'
import assert from 'node:assert/strict'
import {collect,politeRequest,selectSittings} from '../scripts/ivod-transcripts.mjs'

const now = new Date('2026-12-28T11:20:00Z')
const budget = '繼續審查116年度中央政府總預算案。'
const meet = (code, kind='委員會', agenda=budget, date='2026-12-28') =>
  ({會議代碼:code,會議種類:kind,'委員會代號:str':['財政委員會'],會議標題:code,會議資料:[{日期:date,會議事由:agenda}]})
const video = (id, code, functions=['ai-transcript']) => ({IVOD_ID:id,IVOD_URL:'https://ivod.ly.gov.tw/Play/Full/1M/'+id,
  日期:'2026-12-28',會議資料:{會議代碼:code},開始時間:'2026-12-28T09:00:00+08:00',
  結束時間:'2026-12-28T12:00:00+08:00',影片長度:10800,支援功能:functions})
const transcript = {data:{transcript:{whisperx:[{start:0.4,end:3661,text:'現在開會'}]}}}

// replies 依路徑給回應；沒給的逐字稿回 503。
function fake({meets, videos, ok=[], calls=[]}) {
  return async url => {
    const u = new URL(url)
    calls.push(u.pathname)
    if (u.pathname === '/meets') return meets ? Response.json({total:meets.length,meets}) : new Response('',{status:429})
    if (u.pathname === '/ivods') return videos ? Response.json({total:videos.length,ivods:videos}) : new Response('',{status:429})
    return ok.includes(Number(u.pathname.split('/')[2])) ? Response.json(transcript) : new Response('',{status:429})
  }
}

test('只選範圍內議程含總預算的委員會與院會', () => {
  const rows = selectSittings([meet('a'), meet('b','院會'), meet('c','公聽會'), meet('d','委員會','業務報告'),
    meet('e','委員會',budget,'2026-12-01'), meet('f','委員會','甲'.repeat(1000))], ['2026-12-28'])
  assert.deepEqual(rows.map(r => r.會議代碼), ['a','b','f'])
  assert.match(rows[2].備註, /字數上限/)
})

test('沒有影片或逐字稿的場次照實列出，不算失敗', async () => {
  const {index,failed} = await collect({now, request:fake({meets:[meet('a'),meet('b')], videos:[video(2,'b',[])]})})
  assert.equal(failed, false)
  assert.deepEqual(index.場次.map(r => [r.影片編號,r.有逐字稿,r.失敗原因]),
    [[null,false,'LYAPI 尚無完整會議影片'],[2,false,'LYAPI 尚未產生 AI 逐字稿']])
})

test('部分失敗保留成功的逐字稿並記下原因', async () => {
  const {index,files,failed} = await collect({now,
    request:fake({meets:[meet('a'),meet('b')], videos:[video(1,'a'),video(2,'b')], ok:[1]})})
  assert.equal(failed, false)
  const text = files.get('transcripts/2026-12-28-1.txt')
  assert.match(text, /AI 語音轉寫.*不是立法院官方紀錄/)
  assert.match(text, /\[00:00:00-01:01:01\] 現在開會/)
  assert.match(index.場次[1].失敗原因, /HTTP 429/)
  assert.equal(index.場次[1].有逐字稿, false)
})

test('逐字稿全部失敗要標記失敗', async () => {
  const {index,failed} = await collect({now, request:fake({meets:[meet('a')], videos:[video(1,'a')]})})
  assert.equal(failed, true)
  assert.equal(index.場次.length, 1)
})

test('清單讀取失敗不會寫成沒有會議', async () => {
  const first = await collect({now, request:fake({})})
  assert.equal(first.failed, true)
  assert.equal(first.index.場次, null)
  const previous = {清單更新時間:'x', 場次:[{會議代碼:'a'}]}
  const again = await collect({now, previous, request:fake({})})
  assert.deepEqual(again.index.場次, previous.場次)
  assert.equal(again.index.清單更新時間, 'x')
  assert.match(again.index.錯誤, /HTTP 429/)
  const noVideos = await collect({now, request:fake({meets:[meet('a')]})})
  assert.equal(noVideos.failed, true)
  assert.match(noVideos.index.場次[0].失敗原因, /影片清單/)
})

test('已完整的不重抓，影片變長才重抓', async () => {
  const run = (previous, v, calls, ok=[1]) =>
    collect({now, previous, has:() => true, request:fake({meets:[meet('a')], videos:[v], ok, calls})})
  const {index} = await run(null, video(1,'a'), [])
  const calls = []
  const second = await run(index, video(1,'a'), calls)
  assert.deepEqual(calls, ['/meets','/ivods'])
  assert.equal(second.files.size, 0)
  assert.equal(second.index.場次[0].有逐字稿, true)
  const longer = {...video(1,'a'),影片長度:20000}
  assert.equal((await run(index, longer, [])).files.size, 1)
  const broken = (await run(index, longer, [], [])).index.場次[0]
  assert.equal(broken.有逐字稿, true)
  assert.equal(broken.影片秒數, 10800)
  assert.match(broken.失敗原因, /沿用上次/)
})

test('429 等 30 秒重試兩次，請求之間至少 1 秒', async () => {
  const waits = [], agents = []
  const request = politeRequest(async (url,{headers}) => {
    agents.push(headers['User-Agent'])
    return new Response('',{status:url === 'a' ? 429 : 200})
  }, async ms => { waits.push(ms) })
  assert.equal((await request('a')).status, 429)
  assert.equal((await request('b')).status, 200)
  assert.deepEqual(waits, [30000,30000,1000])
  assert.ok(agents.every(a => a.startsWith('LyBudgetBoard/1.0 ')))
})
