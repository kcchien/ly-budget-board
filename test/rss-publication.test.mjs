import test from 'node:test'
import {onRequestGet as shareShard} from '../functions/api/share.js'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {makeRSS,makeRSSBundle,rssVariants} from '../scripts/rss.mjs'
import {writeRSSBackup} from '../scripts/build-rss.mjs'
import {publish,verify,tick} from '../worker/cron.js'
import {onRequestGet} from '../functions/rss.xml.js'
import {indexKey,snapshotKey,checksum,serve} from '../scripts/publication.mjs'
import {committees} from '../scripts/calendar.mjs'
const now=new Date('2026-12-20T00:00:00Z')
const row={id:'301110233820000',date:'2026-12-18',title:'測試預算',status:'交付審查',type:'預算案',org:'行政院',units:committees,latest:'院會'}
const data=()=>({agenda:{at:now.toISOString(),rows:[row]},status:{items:{[row.id]:row.status},check:{sizes:{source:1},total:1,annotated:0,differences:[],missing:[],review:[]},schedule:{coverage:{expected:0,verified:0,sourceRows:1},meetings:[],committees:Object.fromEntries(committees.map(k=>[k,{count:0,next:null}]))}},brief:{total:1,topics:[{}],calendarOK:true,focus:{events:[]},sources:[{ok:true}],meetings:[]}})
function store() {
  const map=new Map()
  return {map,get:async(k,mode)=>mode==='json'?JSON.parse(map.get(k)||'null'):map.get(k),put:async(k,v)=>map.set(k,v),delete:async k=>map.delete(k)}
}
const reader=env=>(site,version)=>verify(site,version,url=>new URL(url).pathname==='/rss.xml'?
  onRequestGet({env,request:new Request(url)}):new URL(url).pathname==='/api/share'?shareShard({env,request:new Request(url)}):serve(env,new URL(url).pathname.split('/').pop()))

test('快照中的 18 個 RSS 與原分類內容相同，日期與 GUID 不因重新發布改變',async()=>{
  const d=data(),db=store()
  const version=await publish(db,{},d,now)
  assert.equal(Object.keys(version.rss).length,18)
  db.map.set(indexKey,JSON.stringify({current:version}))
  for (const v of rssVariants) {
    const expected=makeRSS(d.agenda,{...v,now:now.getTime()})
    assert.equal(await db.get(snapshotKey(version.id,v.key)),expected)
    assert.equal(version.rss[v.key],await checksum(expected))
  }
  await reader({SUBS:db})('https://example.test',version)
  const next=await publish(db,{current:version},d,new Date(now.getTime()+3600000))
  assert.deepEqual(next.rss,version.rss)
})

test('RSS 任一分類寫入中斷不切換，讀回遭改寫兩次即還原整批含 RSS',async()=>{
  for (const writeFailure of [true,false]) {
    const db=store(),env={SUBS:db,SITE:'https://example.test'}
    const run=m=>tick(env,{scheduledTime:now.getTime()+m*60000,cron:'test'},async()=>data(),reader(env),async()=>{})
    await run(0)
    const good=await run(2)
    if (writeFailure) {
      const put=db.put
      db.put=async(k,v)=>{if(k.endsWith(':rss-committee-3'))throw Error('broken write');return put(k,v)}
      const failed=await run(180)
      assert.equal(failed.current.id,good.current.id)
      assert.ok(failed.failure)
    } else {
      const bad=await run(180)
      db.map.set(snapshotKey(bad.current.id,'rss-committee-3'),'tampered')
      assert.equal((await run(182)).badReads,1)
      const restored=await run(188)
      assert.equal(restored.current.id,good.current.id)
      assert.match(restored.failure,/已還原/)
      assert.equal(await db.get(snapshotKey(restored.current.id,'rss-committee-3')),makeRSS(data().agenda,{committee:'財政委員會',now:now.getTime()}))
    }
  }
})

test('舊發布版本仍核對原三份資料，轉版只提前更新一次，清理時刪除廢棄 RSS',async()=>{
  const db=store(),env={SUBS:db,SITE:'https://example.test'}
  const run=m=>tick(env,{scheduledTime:now.getTime()+m*60000,cron:'test'},async()=>data(),reader(env),async()=>{})
  const initial=await run(0)
  const legacy={...initial.current}
  delete legacy.rss
  delete legacy.share
  await verify(env.SITE,legacy,url=>serve(env,new URL(url).pathname.split('/').pop()))
  initial.current=legacy
  initial.current.verified=now.toISOString()
  db.map.set(indexKey,JSON.stringify(initial))
  const updated=await run(2)
  assert.notEqual(updated.current.id,legacy.id)
  assert.equal(Object.keys(updated.current.rss).length,18)
  await run(4)
  const idle=await tick(env,{scheduledTime:now.getTime()+6*60000,cron:'test'},()=>assert.fail('不可重跑'),reader(env),async()=>{})
  assert.equal(idle.current.id,updated.current.id)
  await run(182)
  await run(184)
  await run(362)
  assert.equal(await db.get(snapshotKey(updated.current.id,'rss-all')),undefined)
})

test('部署備份 18 類完整寫入，沿用資料時間，不依賴線上 RSS 端點',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'rss-backup-'))
  try {
    const agenda=data().agenda
    await writeRSSBackup(agenda,dir)
    assert.deepEqual(JSON.parse(await readFile(join(dir,'index.json'),'utf8')),{format:1,at:agenda.at})
    for (const v of rssVariants)
      assert.equal(await readFile(join(dir,v.key+'.xml'),'utf8'),makeRSS(agenda,v))
  } finally {await rm(dir,{recursive:true,force:true})}
})

test('全量 25812 筆資料各分類維持 200 則，請求不讀取全量議案',async()=>{
  const agenda={at:now.toISOString(),rows:Array.from({length:25812},(_,i)=>({...row,id:String(301110233820000+i),title:row.title+'長案名'.repeat(30)}))}
  const bundle=makeRSSBundle(agenda,now.getTime())
  assert.equal(Object.keys(bundle).length,18)
  for (const v of rssVariants) {
    assert.equal((bundle[v.key].match(/<item>/g)||[]).length,200)
    const env={SUBS:{get:async key=>{
      if (key===indexKey) return {current:{id:'full',at:new Date().toISOString(),rss:{[v.key]:'hash'}}}
      assert.equal(key,snapshotKey('full',v.key))
      return bundle[v.key]
    }}}
    const response=await onRequestGet({env,request:new Request('https://example.test/rss.xml?'+v.query)})
    assert.equal(response.status,200)
    assert.equal(await response.text(),bundle[v.key])
  }
})

test('後續快照的日期、狀態與 GUID 更新不需重新部署，午夜前不發布未來事件',async()=>{
  const db=store(),first=data(),tomorrow=new Date('2026-12-21T00:00:00Z')
  first.agenda.rows.push({...row,id:'301110233820001',date:'2026-12-21'})
  first.brief.total=2
  const before=await publish(db,{},first,now)
  assert.doesNotMatch(await db.get(snapshotKey(before.id,'rss-all')),/301110233820001/)
  const next=data()
  next.agenda.rows=[{...row,date:'2026-12-21',status:'三讀'},first.agenda.rows[1]]
  next.brief.total=2
  const after=await publish(db,{current:before},next,tomorrow)
  db.map.set(indexKey,JSON.stringify({current:after,previous:before}))
  const r=await onRequestGet({env:{SUBS:db},request:new Request('https://example.test/rss.xml')})
  assert.equal(r.headers.get('X-Snapshot'),after.id)
  const xml=await r.text()
  assert.match(xml,/301110233820001/)
  assert.match(xml,/301110233820000:2026-12-21:/)
  assert.match(xml,/<pubDate>Sun, 20 Dec 2026 16:00:00 GMT<\/pubDate>/)
  await reader({SUBS:db})('https://example.test',after)
})
