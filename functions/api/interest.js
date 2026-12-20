import {indexKey,snapshotKey} from '../../scripts/publication.mjs'
import { subjects, taipeiDay } from '../../scripts/brief.mjs'

// 只接受明示的議題推薦，和私人關注清單分開。KV 非原子計數，只作低權重參考。
export async function onRequestPost({request,env}) {
  const id = new URL(request.url).searchParams.get('topic')
  if (!env.SUBS || request.headers.get('origin') !== new URL(request.url).origin ||
      request.headers.get('X-Topic-Vote') !== '1')
    return Response.json({ok:false},{status:400})
  if (!subjects.some(s=>s[0]===id)) {
    if (env.PUBLIC_DATA_ORIGIN || !/^event-\d{15}$/.test(id)) return Response.json({ok:false},{status:400})
    const state=await env.SUBS.get(indexKey,'json')
    if (!state?.current) return Response.json({ok:false},{status:503})
    const brief=await env.SUBS.get(snapshotKey(state.current.id,'brief'),'json')
    if (!brief?.focus?.events.some(e=>e.id===id)) return Response.json({ok:false},{status:400})
  }
  const key = 'topic-vote:' + taipeiDay(new Date()) + ':' + id
  const count = Number(await env.SUBS.get(key)) || 0
  if (count < 100) await env.SUBS.put(key,String(count+1),{expirationTtl:8*86400, metadata:{count:count+1}})
  return Response.json({ok:true})
}
