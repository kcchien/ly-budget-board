import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeRSS,makeRSSBundle,xml,committees} from '../scripts/rss.mjs'
import {onRequestGet} from '../functions/rss.xml.js'
import {indexKey,snapshotKey} from '../scripts/publication.mjs'
const row={id:'301110233820000',date:'2026-12-18',title:'預算 <審查> & "紀錄"',status:'交付審查',org:'行政院',type:'預算案',units:['財政委員會'],latest:'財政委員會'}
const data={at:'2026-12-21T00:00:00Z',rows:[row]}
const guids=body=>[...body.matchAll(/<guid[^>]*>(.*?)<\/guid>/g)].map(m=>m[1])
function call(payload=data,query='',extra={}) {
  const bundle=Array.isArray(payload?.rows)?makeRSSBundle(payload):{}
  const env={SUBS:{get:async(key,type)=>key===indexKey?{current:{id:'v1',at:new Date().toISOString(),rss:{'rss-all':'hash'}}}:
    key===snapshotKey('v1','rss-all')?bundle['rss-all']:null},...extra}
  return onRequestGet({env,request:new Request('https://example.org/rss.xml'+query)})
}

test('XML 轉義、非法字元與來源文字安全',()=>{
  assert.equal(xml('<&>"\'\x00\ud800😀'),'&lt;&amp;&gt;&quot;&apos;😀')
  const body=makeRSS(data)
  assert.match(body,/預算 &lt;審查&gt; &amp; &quot;紀錄&quot;/)
  assert.match(body,/<link>https:\/\/ly-budget-board.pages.dev\/#agenda\/301110233820000<\/link>/)
  assert.match(body,/<pubDate>Thu, 17 Dec 2026 16:00:00 GMT<\/pubDate>/)
  assert.match(body,/精確|台灣時間/)
  assert.doesNotMatch(body,/2026-12-21|undefined|null/)
  assert.match(makeRSS({rows:[{...row,org:'<img src=x onerror=alert(1)>'}]}),/&amp;lt;img src=x onerror=alert\(1\)&amp;gt;/)
})

test('擷取重跑、排列與摘要修字不重發，進度改變才產生新事件',()=>{
  const first=makeRSS(data)
  const repeat=makeRSS({...data,at:'2026-12-22T00:00:00Z',rows:[{...row,title:'修正標題'},row]})
  assert.deepEqual(guids(first),guids(repeat))
  for (const update of [{status:'三讀'},{date:'2026-12-19'}])
    assert.notDeepEqual(guids(first),guids(makeRSS({rows:[{...row,...update}]})))
})

test('空值、無效日期、未來日期與缺欄位不捏造時間',()=>{
  const rows=[null,{}, {...row,date:null},{...row,date:'2026-02-30'},{...row,date:'2027-01-01'},{...row,status:''},{...row,id:'bad'},{...row,title:42},{...row,status:42}]
  const body=makeRSS({rows},{now:Date.parse('2026-12-21')})
  assert.deepEqual(guids(body),[])
  assert.doesNotMatch(body,/<lastBuildDate>|<pubDate>|undefined|null/)
  assert.throws(()=>makeRSS(null),/不完整/)
  assert.deepEqual(guids(makeRSS({rows:[]})),[])
})

test('預算與委員會分類沿用資料欄位，聯席與最新單位可訂閱',()=>{
  const law={...row,id:'201110233820000',type:'法律案',units:['內政委員會','財政委員會']}
  const rows=[row,law,{...row,id:'311110233820000',type:'預(決) 算決議案、定期報告',units:[],latest:'內政委員會'}]
  assert.equal(guids(makeRSS({rows},{kind:'budget'})).length,2)
  assert.equal(guids(makeRSS({rows},{committee:committees[0]})).length,2)
  assert.equal(guids(makeRSS({rows},{kind:'budget',committee:committees[0]})).length,1)
  assert.match(makeRSS({rows},{kind:'budget',committee:committees[0]}),/kind=budget&amp;committee=/)
  assert.throws(()=>makeRSS(data,{committee:'任意網址'}),/不支援/)
})

test('輸出順序固定，最新 200 筆，不受來源陣列順序影響',()=>{
  const rows=Array.from({length:205},(_,i)=>({...row,id:String(301110233820000+i)}))
  assert.equal(guids(makeRSS({rows})).length,200)
  assert.equal(makeRSS({rows}),makeRSS({rows:rows.toReversed()}))
})

test('端點回傳 RSS 媒體類型與快照證據，分類錯誤不讀來源',async()=>{
  const response=await call()
  assert.equal(response.status,200)
  assert.equal(response.headers.get('Content-Type'),'application/rss+xml; charset=utf-8')
  assert.equal(response.headers.get('X-Snapshot'),'v1')
  assert.match(await response.text(),/<rss version="2.0"/)
  for (const query of ['?kind=law','?committee=不存在','?url=https://evil.example','?kind=budget&kind=budget']) {
    const r=await call(data,query,{SUBS:{get:()=>assert.fail('無效查詢不應讀來源')}})
    assert.equal(r.status,400)
  }
})

test('來源故障或結構錯誤回傳 503 而非空 feed；保留舊版標記',async()=>{
  for (const payload of [null,{},'bad']) {
    const r=await call(payload)
    assert.equal(r.status,503)
    assert.equal(r.headers.get('Cache-Control'),'no-store')
  }
  const response=await call(data,'',{SUBS:{get:async key=>key===indexKey?{current:{id:'v1',at:'2020-01-01',rss:{'rss-all':'hash'}}}:makeRSS(data)}})
  assert.equal(response.headers.get('X-Agenda-Stale'),'1')
})
