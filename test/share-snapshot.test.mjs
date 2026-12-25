import test from 'node:test'
import assert from 'node:assert/strict'
import {makeShareBundle,shareShardNames,shareShardName,shareShardLimit,serveShareShard,readShareShard} from '../scripts/share-snapshot.mjs'
import {indexKey,snapshotKey,checksum,nextRun} from '../scripts/publication.mjs'
import {onRequestGet} from '../functions/api/share.js'
import {shareModel,shareTarget} from '../scripts/share.mjs'
import {publish,tick,verify,notify} from '../worker/cron.js'
import {onRequestGet as rss} from '../functions/rss.xml.js'
import {serve} from '../scripts/publication.mjs'
import {committees} from '../scripts/calendar.mjs'
import {writeShareBackup} from '../scripts/build-share-backup.mjs'
import {mkdtemp,readFile,rm,writeFile,readdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const at='2026-12-20T00:00:00Z',id='212110273310000'
const row={id,title:'普發現金'.repeat(100),type:'一般提案',session:6,date:'2026-12-18',status:'排入院會(討論事項)',org:'不供分享使用的欄位'}
const agenda={at,rows:[row]},status={check:{differences:[{id}]}}
const bundle=makeShareBundle(agenda,status)
const info={format:1,shards:24,hashes:Object.fromEntries(await Promise.all(Object.entries(bundle).map(async([key,raw])=>[key,await checksum(raw)])))}
const key=shareShardName(id)
function envFor(state={current:{id:'v1',at:new Date().toISOString(),share:info}},values=bundle) {
  const calls=[]
  return {calls,SUBS:{get:async(k,mode)=>{
    calls.push([k,mode]);if(k===indexKey)return state
    assert.equal(mode,'stream');assert.match(k,/:share-[0-9a-f]{2}$/,'不得讀取全量 agenda 或 status')
    return values[k]??values[k.split(':').pop()]??null
  }},ASSETS:{fetch:()=>assert.fail('新版分片不可使用靜態備份掩蓋故障')}}
}

test('分享請求只讀固定 24 分片中的一片，雜湊與案號取樣保留原判讀',async()=>{
  const env=envFor(),r=await serveShareShard(env,key,'https://example.test'),data=await readShareShard(r)
  assert.equal(env.calls.length,2);assert.equal(r.headers.get('X-Snapshot'),'v1')
  assert.deepEqual(shareModel(shareTarget('agenda',id),{},data.agenda,Date.parse(at)+1000,false,data.comparison),shareModel(shareTarget('agenda',id),{},agenda,Date.parse(at)+1000,false,status))
  assert.equal(data.agenda.rows[0].title,row.title);assert.equal(data.agenda.rows[0].session,6)
})
test('25812 案分片完整保留所有分享欄位，無重複或漏案，單片有硬上限',()=>{
  const rows=Array.from({length:25812},(_,i)=>({...row,id:String(202110000000000+i),title:'完整案名'.repeat(20),session:i%6+1}))
  const shards=makeShareBundle({at,rows},{check:{differences:[rows[3],rows[8]]}}),actual=new Map()
  assert.equal(Object.keys(shards).length,24)
  for(const [name,raw] of Object.entries(shards)) {
    assert.ok(Buffer.byteLength(raw)<=shareShardLimit)
    for(const item of JSON.parse(raw).rows) {assert.equal(shareShardName(item.id),name);assert.ok(!actual.has(item.id));actual.set(item.id,item)}
  }
  for(const {id,title,type,session,date,status} of rows) assert.deepEqual(actual.get(id),{id,title,type,session,date,status})
  assert.equal(actual.size,rows.length)
  assert.throws(()=>makeShareBundle({at,rows:[{...row,title:'法'.repeat(200000)}]},status),/上限/)
  assert.throws(()=>makeShareBundle(agenda,{}),/同批來源核對/)
})
test('分片遭改寫、格式不符、串流過大或中斷均拒收',async()=>{
  for(const [raw,hash] of [['{}',info.hashes[key]],['{}',await checksum('{}')],['x'.repeat(shareShardLimit+1),'ignored']]) {
    await assert.rejects(readShareShard(new Response(raw,{headers:{'X-Share-SHA256':hash}})))
  }
  const stream=new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('{'));c.error(Error('interrupted'))}})
  await assert.rejects(readShareShard(new Response(stream)),/interrupted/)
})
test('目前分片缺失只退到同一已發布前版，保留版號與過期警示，來源中斷不回靜態備份',async()=>{
  const current={id:'new',at:new Date().toISOString(),share:info},previous={...current,id:'old'}
  const env=envFor({current,previous},{[snapshotKey('old',key)]:bundle[key]})
  const r=await serveShareShard(env,key,'https://example.test');assert.equal(r.status,200);assert.equal(r.headers.get('X-Snapshot'),'old');assert.equal(r.headers.get('X-Agenda-Stale'),'1')
  for(const testEnv of [envFor({current},{}),envFor({current:{...current,share:{format:2}}}),{SUBS:{get:async()=>{throw Error('offline')}}}]) assert.equal((await serveShareShard(testEnv,key,'https://example.test')).status,503)
  for(const state of [{current,failure:'來源失敗'},{current:{...current,at:'2020-01-01'}}]) assert.equal((await serveShareShard(envFor(state),key,'https://example.test')).headers.get('X-Agenda-Stale'),'1')
})
test('舊格式、首次部署與還原後使用明列的有界部署備份，不解析原全量資料',async()=>{
  for(const state of [null,{current:{id:'legacy'}},{current:{id:'legacy'},failure:'已還原'}]) {
    const paths=[],env={SUBS:{get:async k=>{assert.equal(k,indexKey);return state}},ASSETS:{fetch:async request=>{
      const path=new URL(request.url).pathname;paths.push(path)
      assert.ok(path.startsWith('/share-backup/'))
      return Response.json(path.endsWith('index.json')?{...info,at}:JSON.parse(bundle[key]))
    }}}
    const r=await serveShareShard(env,key,'https://example.test'),data=await readShareShard(r)
    assert.equal(r.headers.get('X-Snapshot'),'backup:'+at);assert.equal(r.headers.get('X-Agenda-Stale'),'1');assert.equal(r.headers.get('X-Share-Backup'),'1');assert.equal(data.stale,true);assert.equal(paths.length,2)
  }
})
test('備份未來日期、缺索引、格式錯誤與 SPA HTML 均回 503',async()=>{
  for(const asset of [()=>new Response(null,{status:404}),()=>Response.json({...info,at:'2099-01-01'}),()=>Response.json({...info,format:2,at}),request=>new URL(request.url).pathname.endsWith('index.json')?Response.json({...info,at}):new Response('<html>',{headers:{'Content-Type':'text/html'}})]) assert.equal((await serveShareShard({SUBS:{get:async()=>null},ASSETS:{fetch:asset}},key,'https://example.test')).status,503)
})
test('公開分片拒絕任意路徑、重複欄位與非數字核對值，預覽只取固定公開來源',async t=>{
  for(const query of ['shard=../agenda','shard=share-18','shard=share-20','shard='+key+'&shard='+key,'shard='+key+'&verify=x','shard='+key+'&private=secret']) assert.equal((await onRequestGet({env:{},request:new Request('https://example.test/api/share?'+query)})).status,400)
  const calls=[];t.mock.method(globalThis,'fetch',async(url,options)=>{calls.push(String(url));assert.equal(options.headers,undefined);assert.equal(options.redirect,'manual');return new Response(bundle[key],{headers:{'Content-Type':'application/json','X-Snapshot':'prod','X-Share-SHA256':info.hashes[key]}})})
  const r=await onRequestGet({env:{PUBLIC_DATA_ORIGIN:'https://production.test'},request:new Request('https://preview.test/api/share?shard='+key,{headers:{cookie:'PRIVATE'}})})
  assert.equal(r.headers.get('X-Snapshot'),'prod');assert.deepEqual(calls,['https://production.test/api/share?shard='+key]);await readShareShard(r)
})
function publicationData(){return {agenda:{at,rows:[row]},status:{...status,items:{[id]:row.status},check:{...status.check,sizes:{source:1},total:1,annotated:0,missing:[],review:[]},schedule:{coverage:{expected:0,verified:0,sourceRows:1},meetings:[],committees:Object.fromEntries(committees.map(k=>[k,{count:0,next:null}]))}},brief:{total:1,topics:[{}],calendarOK:true,focus:{events:[]},sources:[{ok:true}],meetings:[]}}}
function store(){const map=new Map(),puts=[];return {map,puts,get:async(k,mode)=>mode==='json'?JSON.parse(map.get(k)||'null'):map.get(k),put:async(k,v)=>{puts.push(k);map.set(k,v)},delete:async k=>map.delete(k)}}
const reader=env=>(site,v)=>verify(site,v,url=>new URL(url).pathname==='/api/share'?onRequestGet({env,request:new Request(url)}):new URL(url).pathname==='/rss.xml'?rss({env,request:new Request(url)}):serve(env,new URL(url).pathname.split('/').pop()))
test('24 片與來源差異原子發布，任一寫入或讀回失敗保留或還原整個已驗版本',async()=>{
  for(const writeFailure of [true,false]) {
    const db=store(),env={SUBS:db,SITE:'https://example.test'},now=Date.parse(at),run=m=>tick(env,{scheduledTime:now+m*60000,cron:'test'},async()=>publicationData(),reader(env),async()=>{})
    await run(0);const good=structuredClone(await run(2))
    assert.equal(Object.keys(good.current.share.hashes).length,24)
    if(writeFailure){const put=db.put;db.put=async(k,v)=>{if(k.endsWith(':share-0f'))throw Error('broken write');await put(k,v)};const bad=await run(180);assert.equal(bad.current.id,good.current.id);assert.ok(bad.failure);db.put=put;const recovered=await run(196);assert.notEqual(recovered.current.id,good.current.id);const checked=await run(198);assert.ok(checked.current.verified);assert.equal(checked.failure,undefined)}
    else {const bad=structuredClone(await run(180));db.map.set(snapshotKey(bad.current.id,'share-0f'),'tampered');assert.equal((await run(182)).badReads,1);const restored=await run(188);assert.equal(restored.current.id,good.current.id);assert.match(restored.failure,/還原/);assert.equal(db.map.get(snapshotKey(bad.current.id,'share-0f')),undefined)}
  }
})
test('整天含兩端邊界的既有排程只發布 10 次，分享分片新增 240 次寫入且不按案數成長',async()=>{
  const db=store(),env={SUBS:db,SITE:'https://example.test'},start=Date.parse('2026-12-19T21:48:00Z')
  for(let minute=0;minute<=1440;minute+=2) await tick(env,{scheduledTime:start+minute*60000,cron:'test'},async()=>publicationData(),reader(env),async()=>{})
  assert.equal(db.puts.filter(k=>/:share-[0-9a-f]{2}$/.test(k)).length,240)
  assert.equal(db.puts.filter(key=>key===indexKey).length,19) // 最後邊界新發布，兩分鐘後才讀回。
  assert.equal(db.puts.length,469)
})
test('部署備份與發布分片相同，索引雜湊覆蓋每片，原文及比較同批產生',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'share-backup-'))
  try {await writeFile(join(dir,'share-1f.json'),'old');await writeShareBackup(agenda,status,dir);assert.equal((await readdir(dir)).includes('share-1f.json'),false);const manifest=JSON.parse(await readFile(join(dir,'index.json')));assert.deepEqual(manifest,{...info,at});for(const name of shareShardNames)assert.equal(await readFile(join(dir,name+'.json'),'utf8'),bundle[name])}finally{await rm(dir,{recursive:true,force:true})}
})

test('正式站尚未轉版時預覽只使用明列備份，新格式端點故障則保留 503',async t=>{
  let modern=false
  const calls=[]
  t.mock.method(globalThis,'fetch',async url=>{
    calls.push(new URL(url).pathname)
    return String(url).endsWith('/api/health')?Response.json({current:modern?{share:info}:{id:'legacy'}}):new Response('<html>',{headers:{'Content-Type':'text/html'}})
  })
  const env={PUBLIC_DATA_ORIGIN:'https://production.test',ASSETS:{fetch:async request=>Response.json(new URL(request.url).pathname.endsWith('index.json')?{...info,at}:JSON.parse(bundle[key]))}}
  const r=await serveShareShard(env,key,'https://preview.test')
  assert.equal(r.headers.get('X-Share-Backup'),'1');await readShareShard(r)
  modern=true;assert.equal((await serveShareShard(env,key,'https://preview.test')).status,503)
  assert.deepEqual(calls,['/api/share','/api/health','/api/share','/api/health'])
})

test('完整讀回實際發出三資料、18 RSS、24 分享共 45 次，含恢復通知共 46 次',async()=>{
  const db=store(),now=new Date(at),version=await publish(db,{},publicationData(),now),calls=[]
  db.map.set(indexKey,JSON.stringify({current:version}))
  const env={SUBS:db,SITE:'https://example.test',DISCORD_WEBHOOK_URL:'https://notify.example.test/webhook'}
  const request=async(url,options)=>{
    calls.push(String(url))
    assert.equal(options.redirect,'manual','重新導向不可隱藏增加子請求')
    if(new URL(url).hostname==='notify.example.test')return new Response('ok')
    return new URL(url).pathname==='/api/share'?onRequestGet({env,request:new Request(url)}):new URL(url).pathname==='/rss.xml'?rss({env,request:new Request(url)}):serve(env,new URL(url).pathname.split('/').pop())
  }
  await verify(env.SITE,version,request)
  assert.deepEqual(calls.filter(url=>/^\/api\/(agenda|status|brief)$/.test(new URL(url).pathname)).map(url=>new URL(url).pathname).sort(),['/api/agenda','/api/brief','/api/status'])
  assert.equal(calls.filter(url=>new URL(url).pathname==='/rss.xml').length,18)
  assert.equal(new Set(calls.filter(url=>new URL(url).pathname==='/api/share').map(url=>new URL(url).searchParams.get('shard'))).size,24)
  assert.equal(calls.length,45)
  await notify(env,{current:{...version,verified:at},alerted:true},now,request)
  assert.equal(calls.length,46)
  assert.ok(50-calls.length>=4,'保留至少四次外部請求餘裕')
})
test('不相容的 32 片試作快照不能誤讀，轉為 24 片只提早發布一次且清除所有舊片',async()=>{
  const db=store(),env={SUBS:db,SITE:'https://example.test'},start=Date.parse(at),version=await publish(db,{},publicationData(),new Date(start))
  const oldKeys=Array.from({length:32},(_,i)=>'share-'+i.toString(16).padStart(2,'0'))
  const legacy={...version,verified:at,share:{format:1,hashes:Object.fromEntries(oldKeys.map(key=>[key,'a'.repeat(64)]))}}
  db.map.set(indexKey,JSON.stringify({current:legacy}))
  for(const name of oldKeys)db.map.set(snapshotKey(legacy.id,name),'old')
  assert.equal((await serveShareShard(env,key,env.SITE)).status,503)
  const run=m=>tick(env,{scheduledTime:start+m*60000,cron:'test'},async()=>publicationData(),reader(env),async()=>{})
  const next=structuredClone(await run(2));assert.equal(next.current.share.shards,24);assert.notEqual(next.current.id,legacy.id)
  await run(4);const idle=await tick(env,{scheduledTime:start+6*60000,cron:'test'},()=>assert.fail('不可再次轉版'),reader(env),async()=>{});assert.equal(idle.current.id,next.current.id)
  await run(182)
  for(const name of oldKeys)assert.equal(db.map.get(snapshotKey(legacy.id,name)),undefined)
})

test('分片超過 512 KiB 時在任何 KV 寫入前拒收，保留原發布版本',async()=>{
  const db=store(),data=publicationData()
  data.agenda.rows=[{...row,title:'法'.repeat(200000)}]
  await assert.rejects(publish(db,{},data,new Date(at)),/大小上限/)
  assert.deepEqual(db.puts,[])
  assert.equal(db.map.has(indexKey),false)
})
