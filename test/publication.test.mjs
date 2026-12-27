import test from 'node:test'
import {onRequestGet as shareShard} from '../functions/api/share.js'
import assert from 'node:assert/strict'
import {onRequestGet as rss} from '../functions/rss.xml.js'
import {tick,checkChanges,validate,notify,verify,weekNews} from '../worker/cron.js'
import {committees} from '../scripts/calendar.mjs'
import {officialReport} from '../scripts/official.mjs'
import {alerts,serve,nextRun,indexKey,snapshotKey} from '../scripts/publication.mjs'

const start=Date.parse('2026-12-19T21:48:00Z')
const data=()=>({
  agenda:{rows:[{id:'1',status:'交付審查'}],at:new Date(start).toISOString()},
  status:{items:{'1':'交付審查'},schedule:{coverage:{expected:0,verified:0,sourceRows:100},meetings:[],
    committees:Object.fromEntries(committees.map(k=>[k,{count:0,next:null}]))},check:{sizes:{'20-06':100},total:1,differences:[],annotated:0,missing:[],review:[]}},
  brief:{topics:[{}],focus:{events:[]},sources:[{ok:true}],total:1,meetings:[],calendarOK:true},
})
function sandbox() {
  const map=new Map()
  const env={SITE:'https://example.test',SUBS:{
    get:async (key,mode)=>mode==='json'?JSON.parse(map.get(key)||'null'):map.get(key),
    put:async (key,v)=>map.set(key,v),delete:async key=>map.delete(key),
  }}
  const read=async(site,v)=>verify(site,v,url=>new URL(url).pathname==='/rss.xml'?rss({env,request:new Request(url)}):new URL(url).pathname==='/api/share'?shareShard({env,request:new Request(url)}):serve(env,new URL(url).pathname.split('/').pop()))
  const run=(minutes,load=data,check=read)=>tick(env,{scheduledTime:start+minutes*60000,cron:'*/2 * * * *'},load,check,async()=>{})
  return {run,map,env}
}
test('官方來源回傳空清單、缺欄位或 HTTP 故障都須拒收',async()=>{
  for (const list of [[],null,[{}],[{term:'11',sessionPeriod:'05'}]]) {
    await assert.rejects(officialReport({},new Date(),async()=>Response.json({dataList:list})),/格式/)
  }
  await assert.rejects(officialReport({},new Date(),async()=>new Response(null,{status:503})),/無法讀取/)
})
test('不能發布重複案號、大量消失、缺預報或無任何新聞的版本',()=>{
  const old={total:1,sizes:{'20-06':100}}
  for (const change of [d=>d.agenda.rows.push({id:'1'}), d=>d.agenda.rows.pop(), d=>d.brief.calendarOK=false,
    d=>delete d.brief.focus,d=>d.brief.sources[0].ok=false,d=>d.status.check.sizes['20-06']=94]){
    const d=data()
    change(d)
    assert.throws(()=>validate(d,old))
  }
})
test('到期才跑，從外部讀回三份原文並核對，逾期即告警',async()=>{
  const {run}=sandbox()
  const initial=await run(0)
  assert.equal(initial.daily,new Date(start).toISOString())
  assert.equal(initial.current.verified,undefined)
  const checked=await run(2)
  assert.ok(checked.current.verified)
  const idle=await run(4,()=>assert.fail())
  assert.deepEqual(checked,idle)
  assert.equal(alerts(idle,start+196*60000).issues.length,1)
  assert.equal(nextRun('2026-12-19T21:00:00.000Z'),start)
  assert.equal(nextRun('2026-12-19T14:00:00.000Z'),Date.parse('2026-12-19T16:00:00Z'))
})
test('斷線、部分寫入失敗時仍可讀到舊資料與原更新時間',async()=>{
  for (const failWrite of [false,true]) {
    const {run,env}=sandbox()
    await run(0)
    const old=await run(2)
    const save=env.SUBS.put
    if (failWrite) env.SUBS.put=async(k,v)=>{if(k.endsWith(':brief'))throw Error('寫入中斷');return save(k,v)}
    const state=await run(180,()=>{if(!failWrite)throw Error('斷線');return data()})
    assert.deepEqual(state.current,old.current)
    assert.ok(state.failure)
    const res=await serve(env,'agenda')
    assert.equal(res.headers.get('X-Agenda-Stale'),'1')
    assert.equal(res.headers.get('X-Snapshot'),old.current.id)
  }
})
test('新版讀回內容被改寫，第一次重查、第二次還原上次已驗版本',async()=>{
  const {run,map}=sandbox()
  await run(0)
  const good=await run(2)
  const bad=await run(180)
  map.set(snapshotKey(bad.current.id,'brief'),'{}')
  assert.equal((await run(182)).badReads,1)
  const undo=await run(188)
  assert.equal(undo.current.id,good.current.id)
  assert.match(undo.failure,/已還原/)
  assert.equal(JSON.parse(map.get(indexKey)).current.id,good.current.id)
})
test('Discord 只通知故障與已驗證的恢復，傳送失敗可重試，不標記任何人',async()=>{
  const {run,env}=sandbox()
  env.DISCORD_WEBHOOK_URL='https://example.test/mock'
  const calls=[]
  const send=(s)=>notify(env,s,new Date(start+120000),async(url,init)=>{
    const payload=JSON.parse(init.body)
    assert.deepEqual(payload.allowed_mentions.parse,[])
    calls.push(payload.content)
    return new Response('ok')
  })
  const state=await run(0)
  await send(state)
  state.failure='測試'
  await assert.rejects(notify(env,state,new Date(start),()=>new Response(null,{status:429})))
  assert.equal(state.alerted.stale,false)
  await send(state)
  await send(state)
  delete state.failure
  await send(state)
  assert.equal(calls.length,1)
  state.current.verified='ok'
  await send(state)
  await send(state)
  assert.equal(calls.length,2)
  assert.match(calls[1],/恢復/)
})

test('新案不能抵消消失的舊案號，三讀註記改掉也列出案號',()=>{
  const old=[{id:'a',status:'審查完畢(三讀)'}]
  assert.deepEqual(checkChanges(old,[{id:'b'}]),{revised:0,changes:[['a','從 LYAPI 消失']]})
  assert.deepEqual(checkChanges(old,[{id:'a',status:'審查完畢'}]),{revised:1,changes:[['a','三讀註記改為「審查完畢」']]})
  assert.deepEqual(checkChanges(old,[{id:'a',status:'三讀'}]),{revised:1,changes:[]})
})

// 案號與場次可以任意增減，其他欄位維持能通過檢查。
const id=n=>String(202110172930000+n)
function batch(rows,sittings=[]) {
  const d=data()
  d.agenda.rows=rows
  d.brief.total=rows.length
  d.brief.meetings=d.status.schedule.meetings=sittings
  Object.assign(d.status.schedule.coverage,{from:'2026-12-20',to:'2026-12-26',expected:sittings.length,
    verified:sittings.filter(m=>!m.pending).length})
  return d
}
const bills=n=>Array.from({length:n},(_,i)=>({id:id(i),status:'審查完畢(三讀)',date:'2026-12-01'}))
const sitting=(n,date='2026-12-23',more={})=>({date,unit:'內政委員會',time:'09:00-12:00',title:'審查條例',budget:false,
  url:'https://ppg.ly.gov.tw/ppg/sittings/'+n+'/details?meetingDate=115%2F12%2F'+date.slice(-2),...more})

test('10 筆以內的消失、欄位不完整和三讀更正照常發布，紀錄寫明案號，下一版不再重複',async()=>{
  const {run}=sandbox()
  await run(0,()=>batch(bills(40)))
  await run(2)
  const rows=bills(40).slice(3)
  rows[0].status='審查完畢'
  const next=batch(rows)
  next.agenda.skipped=[id(1)]
  next.status.check.missing=[id(2)]
  const state=await run(180,()=>next)
  assert.equal(state.failure,undefined)
  assert.equal(state.current.total,37)
  assert.deepEqual(state.current.review,[id(0)+' 從 LYAPI 消失',id(1)+' LYAPI 欄位不完整或案號重複，這筆沒有收錄',
    id(2)+' 立法院已列，LYAPI 沒有',id(3)+' 三讀註記改為「審查完畢」'])
  assert.match(state.history[0].detail,new RegExp(id(3)+' 三讀註記'))
  assert.deepEqual(alerts(state,start+182*60000).issues,[])
  await run(182)
  const later=await run(360,()=>batch(rows))
  assert.deepEqual(later.current.review,[])
})

test('缺類別對帳隔離在發布紀錄揭示，與其他異動合計仍受 10 筆上限限制',async()=>{
  for (const count of [1,10,11]) {
    const {run}=sandbox()
    await run(0,()=>batch(bills(40)))
    const old=await run(2)
    const next=batch(bills(40).slice(count))
    next.agenda.skipped=[id(0)]
    next.agenda.reconciliation={statuses:[{missing:[id(0)]}]}
    const state=await run(180,()=>next)
    if(count<=10) {
      assert.equal(state.failure,undefined)
      assert.equal(state.current.review.length,count)
      assert.match(state.current.review[0],/缺少議案類別，已按狀態核對案號與總數，這筆沒有收錄/)
      assert.match(state.history[0].detail,/缺少議案類別/)
    } else {
      assert.deepEqual(state.current,old.current)
      assert.ok(state.failure)
    }
  }
})

test('一次超過 10 筆異動時保留上次資料，公開紀錄寫出筆數和其中一筆',async()=>{
  const correct=(rows,n)=>rows.map((row,i)=>i<n?{...row,status:'審查完畢'}:row)
  for (const [rows,reason] of [[bills(29),/少 11 筆/],[correct(bills(40),11),/11 筆議案.*202110172930000/],
    [correct(bills(40).slice(6),5),/11 筆議案/]]) {
    const {run}=sandbox()
    await run(0,()=>batch(bills(40)))
    const old=await run(2)
    const state=await run(180,()=>batch(rows))
    assert.match(state.failure,reason)
    assert.equal(state.history[0].detail,state.failure)
    assert.equal(state.current.id,old.current.id)
  }
})

test('還沒開的會議從兩份資料消失時照常發布，標示到開會日過去；換編號或恢復就不再列',async()=>{
  const {run,map}=sandbox()
  const read=(state,name)=>JSON.parse(map.get(snapshotKey(state.current.id,name)))
  await run(0,()=>batch(bills(2),[sitting(1),sitting(2,'2026-12-24')]))
  await run(2)
  const state=await run(180,()=>batch(bills(2),[sitting(2,'2026-12-24')]))
  assert.equal(state.failure,undefined)
  assert.deepEqual(state.current.removed,['2026-12-23|內政委員會|1'])
  assert.match(state.history[0].detail,/12\/23 內政委員會 的會議已從立法院議程移除/)
  assert.deepEqual(read(state,'brief').removed,state.current.removed)
  assert.deepEqual(read(state,'status').schedule.removed,state.current.removed)
  await run(182)
  assert.deepEqual((await run(360,()=>batch(bills(2),[sitting(2,'2026-12-24')]))).current.removed,state.current.removed)
  await run(362)
  const past=()=>{
    const d=batch(bills(2),[sitting(2,'2026-12-24')])
    d.status.schedule.coverage.from='2026-12-24'
    return d
  }
  assert.deepEqual((await run(540,past)).current.removed,[])
})

test('還沒開的會議一次少掉超過 10 場，視為來源異常',async()=>{
  const {run}=sandbox()
  await run(0,()=>batch(bills(2),Array.from({length:11},(_,i)=>sitting(i+1))))
  await run(2)
  assert.match((await run(180,()=>batch(bills(2)))).failure,/少了 11 場/)
})

test('單場待核對照常發布，寫出是哪一場和原因',async()=>{
  const {run}=sandbox()
  const state=await run(0,()=>batch(bills(2),[sitting(1),sitting(2,'2026-12-24',{pending:'立法院議事網 無法讀取（HTTP 400）'})]))
  assert.equal(state.failure,undefined)
  assert.deepEqual(state.current.review,['12/24 內政委員會 09:00 待核對，立法院議事網 無法讀取（HTTP 400）'])
})

test('已有個別提醒時，停止更新仍另外通知；舊版只記 true 時不重報，也等得到恢復通知',async()=>{
  const {env}=sandbox()
  env.DISCORD_WEBHOOK_URL='https://example.test/mock'
  const calls=[]
  const send=state=>notify(env,state,new Date(start+120000),async(url,init)=>{
    calls.push(JSON.parse(init.body).content)
    return new Response('ok')
  })
  const current={at:new Date(start).toISOString(),verified:'ok',news:1,sources:2,missingNews:['測試報'],review:['個別紀錄']}
  const state={current}
  await send(state)
  assert.match(calls[0],/留意｜個別紀錄$/m)
  assert.doesNotMatch(calls[0],/測試報/)
  state.failure='會議預報 無法讀取，保留上次資料'
  await send(state)
  assert.match(calls[1],/更新異常｜會議預報 無法讀取/)
  assert.doesNotMatch(calls[1],/測試報/)
  await send(state)
  assert.equal(calls.length,2)
  delete state.failure
  current.review=['異動'.repeat(2000)]
  await send(state)
  assert.match(calls[2],/更新恢復/)
  assert.match(calls[2],/留意｜異動/)
  assert.ok(calls[2].length<2000)
  assert.match(calls[2],/#health>$/)
  current.missingNews=[],current.news=2,current.review=[]
  await send(state)
  assert.equal(calls.length,3)

  const legacy={current:{...current,verified:undefined},alerted:true}
  await send(legacy)
  assert.equal(calls.length,3)
  legacy.current.verified='ok'
  await send(legacy)
  assert.match(calls[3],/更新恢復/)
  assert.deepEqual(legacy.alerted,{stale:false,notices:[]})
})

test('健康介面分開停止更新與個別提醒，個別提醒不佔用每頁的提醒列',async()=>{
  const {onRequestGet}=await import('../functions/api/health.js')
  const {run,env,map}=sandbox()
  const partial=data()
  partial.brief.sources.push({name:'測試報',ok:false})
  const state=await run(0,()=>partial)
  state.current.at=new Date().toISOString()
  state.notificationFailed=true
  map.set(indexKey,JSON.stringify(state))
  const info=await (await onRequestGet({env})).json()
  assert.deepEqual(info.issues,[])
  assert.deepEqual(info.notices,['測試報無可用標題','維護通知重試中'])
})

test('以台北時間模擬整天排程，跨日與每天 05:48 都會發布且兩分鐘後讀回',async()=>{
  const {run}=sandbox()
  const releases=[]
  let last
  for(let minute=0;minute<=1442;minute+=2) {
    const state=await run(minute)
    if (state.current.id!==last) {
      last=state.current.id
      releases.push(minute)
      assert.equal(state.current.verified,undefined)
    } else assert.ok(state.current.verified)
    assert.equal(state.failure,undefined)
  }
  assert.deepEqual(releases,[0,180,360,540,720,900,1080,1092,1272,1440])
})

test('同一版資料讀回後，模擬來源中斷再恢復，只在新版本核對成功後報平安',async()=>{
  const {env}=sandbox()
  const calls=[]
  env.DISCORD_WEBHOOK_URL='https://example.test/test'
  const send=(env,state,now)=>notify(env,state,now,async(url,init)=>{
    calls.push(JSON.parse(init.body).content)
    return new Response('ok')
  })
  const read=async(site,v)=>verify(site,v,url=>new URL(url).pathname==='/rss.xml'?rss({env,request:new Request(url)}):new URL(url).pathname==='/api/share'?shareShard({env,request:new Request(url)}):serve(env,new URL(url).pathname.split('/').pop()))
  const run=(m,collect=data)=>tick(env,{scheduledTime:start+m*60000,cron:'*/2 * * * *'},collect,read,send)
  const offline=()=>{throw Error('來源連線失敗')}
  await run(0)
  await run(2)
  await run(180,offline)
  await run(196,offline)
  await run(212)
  assert.equal(calls.length,1)
  await run(214)
  assert.equal(calls.length,2)
  assert.match(calls[0],/異常/)
  assert.match(calls[1],/恢復/)
})

test('導覽列顯示台灣跨日時間，切到備份和舊版時使用實際資料時間',async()=>{
  const {readFileSync}=await import('node:fs')
  const {runInNewContext}=await import('node:vm')
  const target={}
  const ctx={location:{hash:'#home'},$:()=>target,brief:null,agenda:null,official:null}
  const src=readFileSync('public/health.js','utf8').split('async function loadHealth')[0]
  runInNewContext(src+"\npublished='2026-12-19T16:00:00Z';showUpdateTime()",ctx)
  assert.match(target.innerHTML,/議事資料更新.*2026\/12\/20 00:00/)
  ctx.brief={backup:true,at:'2026-12-19T15:30:00Z'}
  ctx.showUpdateTime()
  assert.match(target.innerHTML,/備份資料.*2026\/12\/19 23:30/)
  ctx.location.hash='#agenda'
  ctx.agenda={at:'2026-12-19T14:00:00Z'}
  ctx.showUpdateTime()
  assert.match(target.innerHTML,/沿用舊資料.*2026\/12\/19 22:00/)
  assert.equal(ctx.localStamp('invalid'),'尚無紀錄')
})

test('收到 HTTP 200 但中途逾時，只重抓中斷的資料且使用新計時器',async()=>{
  const {readJSON}=await import('../scripts/source.mjs')
  const signals=[]
  const request=async(url,{signal})=>{
    signals.push(signal)
    if (signals.length===1) return {ok:true,json:async()=>{throw new DOMException('slow body','TimeoutError')}}
    return Response.json({dataList:[1]})
  }
  assert.deepEqual(await readJSON(request,'https://example.test','會議預報'),{dataList:[1]})
  assert.equal(signals.length,2)
  assert.notEqual(signals[0],signals[1])
})

test('來源拒絕、要求等候或資料格式不符，都不可立即重送',async()=>{
  const {readJSON}=await import('../scripts/source.mjs')
  for (const response of [new Response(null,{status:403}),new Response(null,{status:503,headers:{'Retry-After':'120'}}),new Response('not json')]){
    let calls=0
    await assert.rejects(readJSON(async()=>{calls++;return response},'https://example.test','測試來源'), /測試來源/)
    assert.equal(calls,1)
  }
})

test('連線持續失敗時保留原版，只公開來源與原因，首次提早重跑後恢復退避',async()=>{
  const {readJSON}=await import('../scripts/source.mjs')
  const {run}=sandbox()
  await run(0)
  const old=await run(2)
  const offline=()=>readJSON(async()=>{throw new DOMException('PRIVATE','TimeoutError')},'https://example.test','會議預報')
  const first=await run(180,offline)
  assert.equal(first.current.id,old.current.id)
  assert.match(first.failure,/會議預報.*逾時/)
  assert.doesNotMatch(JSON.stringify(first),/PRIVATE/)
  assert.equal(first.retry,start+184*60000)
  assert.deepEqual(await run(182,()=>assert.fail()),first)
  const next=await run(184,offline)
  assert.equal(next.retry,start+199*60000)
  assert.equal((await run(200)).failure,undefined)
})

test('單一新聞失效時正常發布，標明缺少哪一家，不誤報所有議事資料中斷',async()=>{
  const {run}=sandbox()
  const partial=data()
  partial.brief.sources.push({name:'測試報',ok:false})
  await run(0,()=>partial)
  const state=await run(2)
  assert.ok(state.current.verified)
  assert.deepEqual(alerts(state,start+120000),{issues:[],notices:['測試報無可用標題']})
})

test('預覽站只讀四個公開介面，不帶使用者資訊或將關注與推薦轉送正式站',async t=>{
  const {onRequestGet:health}=await import('../functions/api/health.js')
  const {onRequestGet:subscriptions}=await import('../functions/api/subscribe.js')
  const origin='https://example.test'
  const env={PUBLIC_DATA_ORIGIN:origin,SUBS:{get:async key=>{
    assert.match(key,/^watch:v2:[a-f0-9]{64}$/)
    return ['test']
  }}}
  const calls=[]
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    calls.push(url)
    assert.equal(options.headers,undefined)
    assert.equal(options.redirect,'manual')
    return new Response('public',{headers:{'X-Snapshot':'release'}})
  })
  const request=new Request('https://preview.example.test/api/health?id=preview',{headers:{cookie:'test'}})
  await health({env,request})
  for(const name of ['agenda','status','brief'])
    assert.equal((await serve(env,name)).headers.get('X-Snapshot'),'release')
  for(const name of ['interest','subscribe','../subscribe'])
    await assert.rejects(serve(env,name),/非公開/)
  const local=new Request('https://preview.example.test/api/subscribe',{headers:{'X-Watch':'1',cookie:'__Host-lybb='+'a'.repeat(64)}})
  assert.deepEqual((await (await subscriptions({env,request:local})).json()).items,['test'])
  assert.deepEqual(calls,['health','agenda','status','brief'].map(name=>origin+'/api/'+name))
})

test('預覽站拒絕上游重新導向，不把瀏覽器轉往其他網址',async t=>{
  t.mock.method(globalThis,'fetch',async()=>Response.redirect('https://example.test/other'))
  const r=await serve({PUBLIC_DATA_ORIGIN:'https://example.test'},'agenda')
  assert.equal(r.status,502)
  assert.equal(r.headers.has('Location'),false)
})

test('更新紀錄一分鐘內合併請求，成功和失敗都不顯示重新查詢按鈕',async()=>{
  const {readFileSync}=await import('node:fs')
  const {runInNewContext}=await import('node:vm')
  let calls=0,now=100
  const box={}
  const ctx={location:{hash:'#health'},$:id=>id==='#health'?box:{},AbortSignal,
    Date:class extends Date {static now(){return now}},
    stamp:()=>'',link:()=>'',docs:'',fetch:async()=>++calls===1?
      Response.json({issues:[],history:[]}):new Response(null,{status:503})}
  runInNewContext(readFileSync('public/health.js','utf8'),ctx)
  await Promise.all([ctx.loadHealth(),ctx.loadHealth()])
  assert.match(box.innerHTML,/暫無可用資料/)
  assert.doesNotMatch(box.innerHTML,/重新查詢/)
  now+=59999
  await ctx.loadHealth()
  assert.equal(calls,1)
  now++
  await ctx.loadHealth()
  await ctx.loadHealth()
  assert.equal(calls,2)
  assert.match(box.innerHTML,/暫時查不到/)
  assert.doesNotMatch(box.innerHTML,/重新查詢/)
})

test('縮小新聞收錄範圍後，下一輪就重算，讀回後維持原更新間隔',async()=>{
  const {run}=sandbox()
  const old=data()
  old.brief.sources=Array.from({length:5},()=>({ok:true}))
  await run(0,()=>old)
  await run(2)
  const updated=await run(4)
  assert.equal(updated.current.sources,1)
  await run(6)
  const idle=await run(8,()=>assert.fail('重複擷取'))
  assert.equal(idle.current.id,updated.current.id)
  assert.ok(idle.current.verified)
  assert.equal(idle.failure,undefined)
})

test('健康頁只摘要最近一次異常，跨日和多次重試都要等到讀回相符',async()=>{
  const {readFileSync}=await import('node:fs')
  const {runInNewContext}=await import('node:vm')
  const src=readFileSync('public/health.js','utf8')
  const log=[
    ['20T01:30','讀回相符'],['20T01:28','更新完成'],
    ['20T00:22','讀回相符'],['20T00:20','更新完成'],
    ['20T00:04','異常'],['19T23:48','異常'],
    ['19T21:00','讀回相符'],['19T20:45','異常'],
  ].map(([time,event])=>({at:'2026-12-'+time+':00+08:00',event,detail:'逐筆紀錄'}))
  const render=async (issues,verified,notices)=>{
    const box={},banner={}
    const ctx={location:{hash:'#health'},$:id=>id==='#health'?box:id==='#outage'?banner:{},AbortSignal,
      history:{},stamp:()=>'',link:s=>'<a>'+s+'</a>',docs:'',esc:String,
      fetch:async()=>Response.json({issues,notices,history:log,current:{at:log[1].at,verified,total:7,compared:6,annotated:0,different:1}})}
    runInNewContext(src,ctx)
    await ctx.loadHealth()
    assert.equal(banner.innerHTML!=='',issues.length>0)
    assert.doesNotMatch(box.innerHTML,/<details[^>]* open/)
    assert.match(box.innerHTML,/<details id="comparison">.*?比對/s)
    assert.match(box.innerHTML,/<details><summary>查看最近的更新紀錄（8 筆）.*?逐筆紀錄/s)
    return box.innerHTML.split('<details')[0]
  }
  const normal=await render([],log[0].at)
  assert.match(normal,/資料已更新並完成核對/)
  assert.match(normal,/12\/19 23:48 至 12\/20 00:22/)
  assert.doesNotMatch(normal,/逐筆紀錄|12\/19 20:45/)
  assert.doesNotMatch(normal,/要留意/)
  const noted=await render([],log[0].at,['測試報無可用標題','202110172930000 三讀註記改為「審查完畢」'])
  assert.match(noted,/資料已更新並完成核對/)
  assert.match(noted,/這次有 2 筆要留意.*測試報無可用標題.*<a>202110172930000<\/a> 三讀註記/s)
  const failed=await render(['會議預報 無法讀取，保留上次資料'],log[0].at)
  assert.match(failed,/會議預報 無法讀取/)
  assert.doesNotMatch(failed,/已恢復|已更新並完成核對/)
  const pending=await render([])
  assert.match(pending,/正在核對/)
  assert.doesNotMatch(pending,/已恢復/)
})

test('舊版沒有逐場核對資料時立即更新一次，零場議程仍維持正常更新間隔',async()=>{
  const {run,map}=sandbox()
  await run(0)
  const old=await run(2)
  delete old.current.meetingKeys
  map.set(indexKey,JSON.stringify(old))
  const updated=await run(4)
  assert.notEqual(updated.current.id,old.current.id)
  assert.deepEqual(updated.current.meetingKeys,[])
  await run(6)
  const idle=await run(8,()=>assert.fail('重複擷取'))
  assert.equal(idle.current.id,updated.current.id)
  assert.ok(idle.current.verified)
})

test('正式站舊版缺事件資料時提前重算一次，零事件也不重跑',async()=>{
  const {run,map}=sandbox()
  await run(0)
  const old=await run(2)
  delete old.current.focusCount
  map.set(indexKey,JSON.stringify(old))
  const updated=await run(4)
  assert.notEqual(updated.current.id,old.current.id)
  assert.equal(updated.current.focusCount,0)
  await run(6)
  const idle=await run(8,()=>assert.fail('重複擷取'))
  assert.equal(idle.current.id,updated.current.id)
  assert.ok(idle.current.verified)
})

test('切換時舊版焦點改用部署備份，已有事件欄位就直接採用線上資料',async()=>{
  const {readFileSync}=await import('node:fs')
  const {runInNewContext}=await import('node:vm')
  const src=readFileSync('public/front.js','utf8')
  for (const legacy of [true,false]) {
    const calls=[]
    const ctx={AbortSignal,previewCalendar:null,document:{addEventListener(){}},showUpdateTime(){},
      fetch:async url=>{
        calls.push(url)
        return Response.json({topics:[{}],day:'2026-12-20',at:new Date().toISOString(),
          focus:legacy && url==='/api/brief'?undefined:{events:[]}})
      }}
    const result=await runInNewContext(src+'\ngetBrief()',ctx)
    assert.equal(result.backup,legacy)
    assert.deepEqual(calls,legacy?['/api/brief','brief.json']:['/api/brief'])
  }
})

const partialData=()=>{
  const d=data()
  d.brief.sources.push({name:'測試報',ok:false})
  return d
}
function noticeSandbox() {
  const box=sandbox()
  const calls=[],writes=[],sends=[]
  const {env}=box
  env.DISCORD_WEBHOOK_URL='https://example.test/mock'
  const save=env.SUBS.put
  env.SUBS.put=async(k,v)=>{writes.push(k);return save(k,v)}
  const read=async(site,v)=>verify(site,v,url=>new URL(url).pathname==='/rss.xml'?rss({env,request:new Request(url)}):new URL(url).pathname==='/api/share'?shareShard({env,request:new Request(url)}):serve(env,new URL(url).pathname.split('/').pop()))
  const send=(env,state,now)=>{
    sends.push(now)
    return notify(env,state,now,async(url,init)=>{
      calls.push(JSON.parse(init.body).content)
      return new Response('ok')
    })
  }
  const run=(minutes,load=partialData)=>tick(env,{scheduledTime:start+minutes*60000,cron:'*/2 * * * *'},load,read,send)
  return {...box,run,calls,writes,sends}
}

test('只有新聞來源缺漏時不發通知，持續缺漏也不重寫 KV 或重呼叫通知',async()=>{
  const {run,calls,writes,sends}=noticeSandbox()
  await run(0)
  await run(2)
  writes.length=sends.length=0
  for (const minute of [4,6,8]) await run(minute)
  assert.deepEqual([calls,writes,sends],[[],[],[]])
  assert.deepEqual(alerts(await run(10),start+600000).notices,['測試報無可用標題'])
})

test('正式站舊狀態記著新聞提醒時，上線後只改記一次，不誤發也不漏掉新的議案提醒',async()=>{
  const {run,map,calls,writes}=noticeSandbox()
  await run(0)
  const old=await run(2)
  old.current.review=['已通知的紀錄','新的紀錄']
  old.alerted={stale:false,notices:['測試報無可用標題','已通知的紀錄']}
  map.set(indexKey,JSON.stringify(old))
  writes.length=0
  await run(4)
  await run(6)
  assert.equal(calls.length,1)
  assert.match(calls[0],/留意｜新的紀錄\n/)
  assert.equal(writes.length,1)
})

test('新聞缺漏時，停止更新和恢復仍通知，不帶新聞來源文字',async()=>{
  const {run,calls}=noticeSandbox()
  await run(0)
  await run(2)
  await run(180,()=>{throw Error('來源連線失敗')})
  await run(196)
  await run(198)
  assert.equal(calls.length,2)
  assert.match(calls[0],/更新異常/)
  assert.match(calls[1],/更新恢復/)
  assert.doesNotMatch(calls.join(),/測試報/)
})

test('抓不到的新聞來源沿用七天內讀過的標題，過期的排除，全部抓不到時仍標為未讀到',async()=>{
  const {env,map}=sandbox()
  const item=(name,host,n,date)=>({name,title:'舊標題'+n,date,url:host+n+(name==='中央通訊社'?'.aspx':'')})
  const ltn=item('自由時報','https://news.ltn.com.tw/news/politics/breakingnews/',1,'2026-12-22')
  const expired=item('自由時報','https://news.ltn.com.tw/news/politics/breakingnews/',2,'2026-12-21')
  const cna=item('中央通訊社','https://www.cna.com.tw/news/aipl/',3,'2026-12-28')
  map.set('news:week',JSON.stringify([ltn,expired]))
  const sources=ok=>[{name:'中央通訊社',ok},{name:'自由時報',ok:false}]
  const at='2026-12-28T00:00:00Z'
  const partial=await weekNews(env.SUBS,{at,sources:sources(true),articles:[cna]})
  assert.deepEqual(partial.articles,[cna,ltn])
  assert.deepEqual(partial.sources,sources(true))
  const none=await weekNews(env.SUBS,{at,sources:sources(false),articles:[]})
  assert.deepEqual(none.articles,[cna,ltn])
  assert.ok(none.sources.every(s=>!s.ok))
})
