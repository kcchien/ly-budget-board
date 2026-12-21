import test from 'node:test'
import {onRequestGet as shareShard} from '../functions/api/share.js'
import assert from 'node:assert/strict'
import {onRequestGet as rss} from '../functions/rss.xml.js'
import {tick,checkChanges,validate,notify,verify} from '../worker/cron.js'
import {committees} from '../scripts/calendar.mjs'
import {officialReport} from '../scripts/official.mjs'
import {alerts,serve,nextRun,indexKey,snapshotKey} from '../scripts/publication.mjs'

const start=Date.parse('2026-12-19T21:48:00Z')
const data=()=>({
  agenda:{rows:[{id:'1',status:'交付審查'}],at:new Date(start).toISOString()},
  status:{items:{'1':'交付審查'},schedule:{coverage:{expected:0,verified:0,sourceRows:100},meetings:[],
    committees:Object.fromEntries(committees.map(k=>[k,{count:0,next:null}]))},check:{sizes:{'20-06':100},total:1,differences:[],annotated:0}},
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
  assert.equal(alerts(idle,start+196*60000).length,1)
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
  assert.equal(state.alerted,undefined)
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

test('新案不能抵消消失的舊案號，三讀消失須保留原版',()=>{
  const old=[{id:'a',status:'審查完畢(三讀)'}]
  assert.throws(()=>checkChanges(old,[{id:'b'}]),/案號消失/)
  assert.throws(()=>checkChanges(old,[{id:'a',status:'交付審查'}]),/三讀/)
  assert.equal(checkChanges(old,[{id:'a',status:'三讀'}]),1)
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
  assert.deepEqual(alerts(state,start+120000),['測試報無可用標題'])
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
  const render=async (issues,verified)=>{
    const box={}
    const ctx={location:{hash:'#health'},$:id=>id==='#health'?box:{},AbortSignal,
      history:{},stamp:()=>'',link:()=>'',docs:'',esc:String,
      fetch:async()=>Response.json({issues,history:log,current:{at:log[1].at,verified,total:7,compared:6,annotated:0,different:1}})}
    runInNewContext(src,ctx)
    await ctx.loadHealth()
    assert.doesNotMatch(box.innerHTML,/<details[^>]* open/)
    assert.match(box.innerHTML,/<details id="comparison">.*?比對/s)
    assert.match(box.innerHTML,/<details><summary>查看最近的更新紀錄（8 筆）.*?逐筆紀錄/s)
    return box.innerHTML.split('<details')[0]
  }
  const normal=await render([],log[0].at)
  assert.match(normal,/資料已更新並完成核對/)
  assert.match(normal,/12\/19 23:48 至 12\/20 00:22/)
  assert.doesNotMatch(normal,/逐筆紀錄|12\/19 20:45/)
  const partial=await render(['部分新聞來源無可用標題'],log[0].at)
  assert.match(partial,/部分新聞來源無可用標題/)
  assert.doesNotMatch(partial,/已恢復|已更新並完成核對/)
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
