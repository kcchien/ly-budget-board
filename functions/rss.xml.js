import {indexKey,snapshotKey,nextRun,grace} from '../scripts/publication.mjs'
import {rssVariants} from '../scripts/rss.mjs'

const failure=()=>new Response('RSS 暫時無法取得，請稍後重試。',{status:503,headers:{'Cache-Control':'no-store','Retry-After':'300'}})
const headers={'Content-Type':'application/rss+xml; charset=utf-8','Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff'}
export async function onRequestGet({env,request}) {
  const query=new URL(request.url).searchParams
  const kind=query.get('kind') || ''
  const committee=query.get('committee') || ''
  const variant=rssVariants.find(v=>(v.kind || '')===kind && (v.committee || '')===committee)
  if (!variant || [...query.keys()].some(k=>!['kind','committee','verify'].includes(k)) ||
      ['kind','committee','verify'].some(k=>query.getAll(k).length>1) ||
      (query.has('verify') && !/^\d+$/.test(query.get('verify'))))
    return new Response('不支援的訂閱分類',{status:400})
  try {
    if (env.PUBLIC_DATA_ORIGIN) {
      const url=new URL('/rss.xml',env.PUBLIC_DATA_ORIGIN)
      url.search=query.toString()
      const source=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000)})
      return source.ok ? source : failure()
    }
    const state=await env.SUBS.get(indexKey,'json')
    for (const version of [state?.current,state?.previous]) {
      if (!version?.rss?.[variant.key]) continue
      const body=await env.SUBS.get(snapshotKey(version.id,variant.key),'stream')
      if (!body) continue
      const responseHeaders={...headers,'X-Snapshot':version.id}
      if (version!==state.current || state.failure || Date.now()>nextRun(version.at)+grace)
        responseHeaders['X-Agenda-Stale']='1'
      if (query.has('verify')) responseHeaders['Cache-Control']='no-store'
      return new Response(body,{headers:responseHeaders})
    }
    // 舊快照尚未轉版或還原到舊格式時，使用本次部署的明確備份；不重算全量議案。
    // 新格式快照缺失則保留 503，不能用備份掩蓋發布故障。
    if (state?.current?.rss) return failure()
    const manifest=await env.ASSETS.fetch(new URL('/rss-backup/index.json',request.url))
    if (!manifest.ok) return failure()
    const info=await manifest.json()
    if (info.format!==1 || !Number.isFinite(Date.parse(info.at)) || Date.parse(info.at)>Date.now()) return failure()
    const source=await env.ASSETS.fetch(new URL('/rss-backup/'+variant.key+'.xml',request.url))
    if (!source.ok || !source.headers.get('Content-Type')?.includes('xml')) return failure()
    return new Response(source.body,{headers:{...headers,'Cache-Control':'no-store','X-Snapshot':'backup:'+info.at,
      'X-RSS-Backup':'1','X-Agenda-Stale':'1'}})
  } catch {
    return failure()
  }
}
