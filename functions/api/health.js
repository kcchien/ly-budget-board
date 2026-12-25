import {indexKey,alerts,nextRun,readPublicData} from '../../scripts/publication.mjs'

export async function onRequestGet({env}) {
  if (env.PUBLIC_DATA_ORIGIN) return readPublicData(env.PUBLIC_DATA_ORIGIN,'health')
  const state=await env.SUBS.get(indexKey,'json') || {}
  const {issues,notices}=alerts(state)
  if (state.notificationFailed) notices.push('維護通知重試中')
  const cur=state.current
  const info={
    issues,notices,current:cur,previous:state.previous?.at,attemptedAt:state.attemptedAt,
    next:cur && new Date(nextRun(cur.at)).toISOString(),retry:state.retry,trigger:state.trigger,
    daily:state.daily,history:state.history||[],
  }
  return Response.json(info,{headers:{'cache-control':'no-store'}})
}
