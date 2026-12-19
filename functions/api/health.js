import {indexKey,alerts,nextRun} from '../../scripts/publication.mjs'

export async function onRequestGet({env}) {
  const state=await env.SUBS.get(indexKey,'json') || {}
  const issues=alerts(state)
  if (state.notificationFailed) issues.push('維護通知重試中')
  const cur=state.current
  const info={
    issues,current:cur,previous:state.previous?.at,attemptedAt:state.attemptedAt,
    next:cur && new Date(nextRun(cur.at)).toISOString(),retry:state.retry,trigger:state.trigger,
    daily:state.daily,history:state.history||[],paused:!!state.paused,
  }
  return Response.json(info,{headers:{'cache-control':'no-store'}})
}
