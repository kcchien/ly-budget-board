import {makeShareBundle,shareShardNames,shareShardCount,validShareManifest} from '../scripts/share-snapshot.mjs'
import {makeRSSBundle,rssVariants} from '../scripts/rss.mjs'
import {SourceError} from '../scripts/source.mjs'
import {collectAgenda} from '../scripts/agenda.mjs'
import {officialReport} from '../scripts/official.mjs'
import {collectNews,newsSourceCount,newsWindow} from '../scripts/news.mjs'
import {verifiedCalendar,validateSchedule} from '../scripts/calendar.mjs'
import {fullAgendaRequest} from '../scripts/agenda-full-text.mjs'
import {makeBrief,taipeiDay} from '../scripts/brief.mjs'
import {indexKey,feeds,snapshotKey,checksum,alerts,nextRun} from '../scripts/publication.mjs'

async function votes(store,now) {
  const {keys} = await store.list({prefix:'topic-vote:'})
  const start = taipeiDay(new Date(now.getTime()-6*86400000))
  const counts = {}
  for (const {name,metadata} of keys) {
    const [,date,id] = name.split(':')
    if (date>=start && date<=taipeiDay(now)) counts[id]=(counts[id]||0)+(metadata?.count||0)
  }
  return counts
}

export function checkChanges(previous,rows) {
  const current=new Map(rows.map(x=>[x.id,x]))
  let revised=0
  for (const old of previous) {
    const row=current.get(old.id)
    if (!row) throw Error('上一批案號消失')
    if (row.status!==old.status || row.date!==old.date) revised++
    if (old.status.includes('三讀') && !row.status.includes('三讀')) throw Error('三讀紀錄消失，需比對原案')
  }
  return revised
}

export function validate(data,old) {
  const {agenda,status,brief} = data
  const count=agenda.rows.length
  const sizes=status.check.sizes
  if (!count || count!==new Set(agenda.rows.map(a=>a.id)).size || count!==brief.total) throw Error('議案筆數或唯一性檢查失敗')
  if (!Array.isArray(brief.focus?.events) || !brief.topics.length || !brief.calendarOK || !brief.sources.some(s=>s.ok)) throw Error('焦點、預報或全部新聞來源讀取失敗')
  const meetingKeys=validateSchedule(status.schedule,brief.meetings,old?.meetingKeys)
  if (old) {
    if (count<old.total || Object.keys(old.sizes).some(k=>!(sizes[k]>=old.sizes[k]*0.95)))
      throw Error('議案減少或來源筆數下降超過 5%，請確認')
    if (old.total && Math.abs(count-old.total)>old.total*0.2) throw Error('議案筆數異常增加')
  }
  return meetingKeys
}

async function collect(store,now) {
  // 預留新聞、寫入及通知時間，避免重試拖到下一次兩分鐘排程。
  const deadline = AbortSignal.timeout(95000)
  const request = (url,{signal,headers}) => {
    if (deadline.aborted) throw new SourceError('議事資料擷取超過 95 秒', true)
    return fetch(url,{headers,signal:AbortSignal.any([deadline,signal])})
  }
  const agenda = await collectAgenda(request)
  const calendar = await verifiedCalendar(fullAgendaRequest(request,now),now)
  const status = await officialReport(agenda,now,request,calendar)
  const news = await collectNews(fetch,now)
  const history=newsWindow(news,await store.get('news:week','json') || [])
  if (news.articles.length) await store.put('news:week',JSON.stringify(history),{expirationTtl:7*86400})
  const available=new Set(news.sources.filter(s=>s.ok).map(s=>s.name))
  news.articles=history.filter(a=>available.has(a.name))
  const brief = makeBrief(agenda,news,calendar,now,await votes(store,now))
  return {agenda,status,brief}
}

export async function publish(db,state,data,now) {
  const {agenda,status,brief}=data
  const meetingKeys=validate(data,state.current)
  let revised
  if (state.current) {
    const previous=await db.get(snapshotKey(state.current.id,'agenda'),'json')
    if (!previous?.rows?.length) throw Error('無法讀取上次的議案')
    revised=checkChanges(previous.rows,agenda.rows)
  }
  const at=now.toISOString()
  const id=String(now.getTime())
  const shareBundle=makeShareBundle(agenda,status)
  const hashes={}
  for (const name of feeds) {
    const raw=JSON.stringify(data[name])
    hashes[name]=await checksum(raw)
    await db.put(snapshotKey(id,name),raw)
  }
  const rss={}
  for (const [key,xml] of Object.entries(makeRSSBundle(agenda,now.getTime()))) {
    rss[key]=await checksum(xml)
    await db.put(snapshotKey(id,key),xml)
  }
  const share={format:1,shards:shareShardCount,hashes:{}}
  for(const [key,raw] of Object.entries(shareBundle)) {
    share.hashes[key]=await checksum(raw)
    await db.put(snapshotKey(id,key),raw)
  }
  const {total,annotated,differences,sizes}=status.check
  const version={id,at,hashes,rss,share,revised,focusCount:brief.focus.events.length,total:agenda.rows.length,agendaAt:agenda.at,sizes,compared:total,
    annotated,different:differences.length-annotated,budgets:Object.keys(status.items).length,
    meetingKeys,committees:new Set(status.schedule.meetings.filter(m=>m.budget).map(m=>m.unit)).size,meetings:brief.meetings.length,
    news:brief.sources.filter(s=>s.ok).length,sources:brief.sources.length,
    missingNews:brief.sources.filter(s=>!s.ok).map(s=>s.name)}
  return version
}

export async function verify(site,version,request=fetch) {
  // Free 每次最多 50 次外部子請求：三份資料 + 18 RSS + 24 分享 = 45，含通知 46。
  // 分類增加後仍須在下一輪兩分鐘觸發前結束，保留狀態寫入與通知時間。
  const deadline=AbortSignal.timeout(90000)
  const read=url=>{
    if (deadline.aborted) throw Error('發布讀回核對超過 90 秒')
    return request(url,{signal:AbortSignal.any([deadline,AbortSignal.timeout(25000)]),redirect:'manual'})
  }
  for (const name of feeds) {
    const r=await read(site+'/api/'+name+'?verify='+version.id)
    if (!r.ok || r.headers.get('X-Snapshot')!==version.id || await checksum(await r.arrayBuffer())!==version.hashes[name])
      throw Error('發布後讀回不符，請檢查 '+name)
  }
  if (version.rss) for (const v of rssVariants) {
    const query=new URLSearchParams(v.query)
    query.set('verify',version.id)
    const r=await read(site+'/rss.xml?'+query)
    if (!r.ok || r.headers.get('X-Snapshot')!==version.id || await checksum(await r.arrayBuffer())!==version.rss[v.key])
      throw Error('發布後 RSS 讀回不符，請檢查 '+v.key)
  }
  if(version.share) for(const key of shareShardNames) {
    const r=await read(site+'/api/share?shard='+key+'&verify='+version.id)
    if(!r.ok || r.headers.get('X-Snapshot')!==version.id || await checksum(await r.arrayBuffer())!==version.share.hashes[key])
      throw Error('發布後分享分片讀回不符，請檢查 '+key)
  }
}

export async function notify(env,state,now,request=fetch) {
  const problems=alerts(state,now.getTime())
  const open=!!problems.length
  if (!!state.alerted===open) return
  const text=open?'更新異常｜'+problems.join('、'):'更新恢復｜線上資料已重新核對'
  if (!open && !state.current?.verified) return
  if (!env.DISCORD_WEBHOOK_URL) throw Error('缺少通知設定')
  const url=new URL(env.DISCORD_WEBHOOK_URL)
  url.searchParams.set('wait','true')
  const res=await request(url,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({content:(env.SITE==='https://ly-budget-board.pages.dev'?'國會進行式 正式站｜':'國會進行式 Beta｜')+text+'\n<'+env.SITE+'/#health>',allowed_mentions:{parse:[]}}),
    redirect:'manual',signal:AbortSignal.timeout(10000)})
  if (!res.ok) throw Error('通知傳送失敗')
  state.alerted=open
}

export function record(state,at,event,detail) {
  state.history=[{at,event,detail},...(state.history||[])].slice(0,24)
}
export async function tick(env,event,collectData=collect,readBack=verify,send=notify) {
  const db=env.SUBS
  const now=new Date(event.scheduledTime)
  const at=now.toISOString()
  const state=await db.get(indexKey,'json') || {}
  const cur=state.current
  const before=JSON.stringify(state)
  let discard
  if (!state.retry || now.getTime()>=state.retry) {
    const verifyOnly = cur && !cur.verified && now-Date.parse(cur.at)>=120000
    const daily=at.slice(11,16)==='21:48'
    // 舊版缺 RSS、分享分片、事件焦點或逐場核對資料時重算一次，合法空清單不重跑。
    if (verifyOnly || !cur?.rss || !validShareManifest(cur.share) || !cur.meetingKeys || cur.focusCount==null || cur.sources>newsSourceCount || now.getTime()>=nextRun(cur.at)) {
      state.attemptedAt=at
      state.trigger=event.cron
      try {
        if (verifyOnly) {
          await readBack(env.SITE,cur)
          cur.verified=at
          record(state,at,'讀回相符','議案、排審、焦點與 RSS 均與發布版本相符')
        } else {
          const data=await collectData(db,now)
          const next=await publish(db,state,data,now)
          discard=state.previous
          state.previous=cur
          state.current=next
          if (daily) state.daily=at
          record(state,at,'更新完成',next.total+' 個案號，等待線上核對')
        }
        delete state.failure
        delete state.retry
        delete state.badReads
      } catch (error) {
        // 不公開第三方錯誤或憑證。
        const sourceFailure = error instanceof SourceError
        const quickRetry = sourceFailure && error.transient && !state.failure
        state.failure = verifyOnly ? '線上讀回不符，正在複查'
          : sourceFailure ? error.message+'，保留上次資料'
          : '更新未通過來源或完整性檢查，保留上次資料'
        state.retry=now.getTime()+(verifyOnly ? 5 : quickRetry ? 4 : 15)*60000
        if (verifyOnly && (state.badReads=(state.badReads||0)+1)>=2 && state.previous?.verified) {
          discard=cur
          state.current=state.previous
          delete state.previous
          state.failure='兩次讀回不符，已還原上一版'
          delete state.badReads
        }
        record(state,at,'異常',state.failure)
        console.error(state.failure,error.message)
      }
    }
  }
  if (JSON.stringify(state)!==before || state.notificationFailed || !!state.alerted!==!!alerts(state,now.getTime()).length) {
    try {
      await send(env,state,now)
      delete state.notificationFailed
    } catch {
      state.notificationFailed=true
      console.error('維護通知失敗，下次排程重試')
    }
    // 議案、排審、焦點、RSS 與分享分片全部寫好才切換。前一版留給讀取與還原。
    await db.put(indexKey,JSON.stringify(state))
    if (discard) for (const name of [...feeds,...(discard.rss?rssVariants.map(v=>v.key):[]),...Object.keys(discard.share?.hashes || {}).filter(key=>/^share-[0-9a-f]{2}$/.test(key))])
      await db.delete(snapshotKey(discard.id,name))
  }
  return state
}
export default {
  async scheduled(event,env,ctx) {ctx.waitUntil(tick(env,event))},
}
