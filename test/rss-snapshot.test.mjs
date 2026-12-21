import test from 'node:test'
import assert from 'node:assert/strict'
import {onRequestGet} from '../functions/rss.xml.js'
import {indexKey,snapshotKey} from '../scripts/publication.mjs'
const body='<?xml version="1.0"?><rss version="2.0"><channel><title>test</title></channel></rss>'

test('RSS 請求只串流讀取所選 XML，不讀取或解析全量議案',async()=>{
  const calls=[]
  const env={SUBS:{get:async(key,mode)=>{
    calls.push([key,mode])
    if (key===indexKey) return {current:{id:'v1',at:new Date().toISOString(),rss:{'rss-all':'hash'}}}
    assert.equal(key,snapshotKey('v1','rss-all'),'不可在 RSS 請求讀取全量 agenda')
    assert.equal(mode,'stream')
    return body
  }}}
  const response=await onRequestGet({env,request:new Request('https://example.test/rss.xml')})
  assert.equal(response.status,200)
  assert.equal(await response.text(),body)
  assert.equal(calls.length,2)
})

function request(query='') {return new Request('https://example.test/rss.xml'+query)}
function assets(at='2026-12-20T00:00:00Z',xml=body) {
  const calls=[]
  return {calls,fetch:async url=>{
    calls.push(String(url))
    return String(url).endsWith('/index.json')?Response.json({format:1,at}):new Response(xml,{headers:{'Content-Type':'application/xml'}})
  }}
}
const current=(id='v1',at=new Date().toISOString())=>({id,at,rss:{'rss-all':'hash'}})

test('新版缺 XML 時使用同分類的已發布前版，標記原版號與過期',async()=>{
  const env={SUBS:{get:async key=>key===indexKey?{current:current(),previous:current('v0')}:
    key===snapshotKey('v0','rss-all')?body:null}}
  const r=await onRequestGet({env,request:request()})
  assert.equal(r.status,200)
  assert.equal(r.headers.get('X-Snapshot'),'v0')
  assert.equal(r.headers.get('X-Agenda-Stale'),'1')
  assert.equal(await r.text(),body)
})

test('新版 XML 缺失不得用靜態備份掩蓋故障；整個來源中斷也回 503',async()=>{
  for (const get of [async key=>key===indexKey?{current:current()}:null,async()=>{throw Error('offline')}]) {
    const env={SUBS:{get},ASSETS:{fetch:()=>assert.fail('新版故障不可回備份')}}
    const r=await onRequestGet({env,request:request()})
    assert.equal(r.status,503)
    assert.equal(r.headers.get('Cache-Control'),'no-store')
  }
})

test('首次部署、舊快照與還原到舊版時只串流部署備份，不讀全量資料',async()=>{
  for (const state of [null,{current:{id:'old',at:'2026-12-20'}},{current:{id:'old',at:'2026-12-20'},failure:'已還原'}]) {
    const ASSETS=assets()
    const env={ASSETS,SUBS:{get:async key=>{assert.equal(key,indexKey);return state}}}
    const r=await onRequestGet({env,request:request('?kind=budget&committee='+encodeURIComponent('財政委員會'))})
    assert.equal(r.status,200)
    assert.equal(r.headers.get('X-RSS-Backup'),'1')
    assert.equal(r.headers.get('X-Agenda-Stale'),'1')
    assert.equal(r.headers.get('X-Snapshot'),'backup:2026-12-20T00:00:00Z')
    assert.equal(r.headers.get('Cache-Control'),'no-store')
    assert.equal(await r.text(),body)
    assert.match(ASSETS.calls[1],/rss-backup\/rss-budget-committee-3.xml$/)
  }
})

test('備份缺索引、未來時間、錯誤格式、缺檔或 SPA 回傳 200 HTML 均回 503',async()=>{
  for (const ASSETS of [
    {fetch:async()=>new Response(null,{status:404})},assets('2099-01-01'),assets('invalid'),
    {fetch:async()=>Response.json({format:2,at:'2026-12-20'})},
    {fetch:async url=>String(url).endsWith('json')?Response.json({format:1,at:'2026-12-20'}):new Response(null,{status:404})},
    {fetch:async url=>String(url).endsWith('json')?Response.json({format:1,at:'2026-12-20'}):new Response('<html>',{headers:{'Content-Type':'text/html'}})},
  ]) {
    const r=await onRequestGet({env:{SUBS:{get:async()=>null},ASSETS},request:request()})
    assert.equal(r.status,503)
  }
})

test('正式新版保留失敗與過期標頭，線上核對用唯一版號並禁止快取',async()=>{
  for (const state of [{current:current(),failure:'來源失敗'},{current:current('v1','2020-01-01')}]) {
    const env={SUBS:{get:async key=>key===indexKey?state:body}}
    const r=await onRequestGet({env,request:request('?verify=123')})
    assert.equal(r.headers.get('X-Agenda-Stale'),'1')
    assert.equal(r.headers.get('Cache-Control'),'no-store')
    assert.equal(await r.text(),body)
  }
  for (const query of ['?verify=x','?verify=1&verify=2'])
    assert.equal((await onRequestGet({env:{},request:request(query)})).status,400)
})

test('預覽站只轉送固定 RSS 分類，不轉送 Cookie 且拒絕重新導向',async t=>{
  const calls=[]
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    calls.push(String(url))
    assert.equal(options.headers,undefined)
    assert.equal(options.redirect,'manual')
    return calls.length===1?new Response(body,{headers:{'X-Snapshot':'prod'}}):Response.redirect('https://other.test')
  })
  const env={PUBLIC_DATA_ORIGIN:'https://production.test'}
  const r=await onRequestGet({env,request:new Request('https://preview.test/rss.xml?kind=budget',{headers:{cookie:'PRIVATE'}})})
  assert.equal(r.headers.get('X-Snapshot'),'prod')
  assert.equal(await r.text(),body)
  assert.equal((await onRequestGet({env,request:request()})).status,503)
  assert.deepEqual(calls,['https://production.test/rss.xml?kind=budget','https://production.test/rss.xml'])
})
