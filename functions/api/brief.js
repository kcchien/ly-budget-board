import {onRequestGet as readAgenda} from './agenda.js'
import {makeBrief,taipeiDay} from '../../scripts/brief.mjs'
import {collectCalendar} from '../../scripts/calendar.mjs'
import {collectNews} from '../../scripts/news.mjs'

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
export async function onRequestGet(ctx) {
  const store = ctx.env.SUBS
  const now = new Date()
  const key = 'brief:v1'
  const headers = {'cache-control':'public, max-age=300'}
  const old = await store.get(key,'json')
  if (old && old.day === taipeiDay(now) && now-Date.parse(old.at)<3*3600000)
    return Response.json(old,{headers})
  try {
    const [response,news,calendar,counts] = await Promise.all([
      readAgenda(ctx), collectNews(fetch,now),collectCalendar(fetch,now).catch(()=>null),votes(store,now).catch(()=>({})),
    ])
    if (!response.ok) throw Error('議案清單無法使用')
    const data = makeBrief(await response.json(),news,calendar,now,counts)
    if (!data.topics.length) throw Error('未配對到議題')
    if (!data.calendarOK || !data.sources.some(s=>s.ok)) {
      if (old && old.day===data.day && old.calendarOK && old.sources.some(s=>s.ok)) throw Error('來源暫時中斷')
    }
    await store.put(key, JSON.stringify(data))
    return Response.json(data,{headers})
  } catch (e) {
    console.error(String(e))
    if (old) return Response.json({...old,stale:true},{headers})
    return Response.json({ok:false},{status:503})
  }
}
