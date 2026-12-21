import {serve} from '../scripts/publication.mjs'
import {makeRSS,committees} from '../scripts/rss.mjs'

export async function onRequestGet({env,request}) {
  const query=new URL(request.url).searchParams
  const kind=query.get('kind') || ''
  const committee=query.get('committee') || ''
  if ([...query.keys()].some(k=>!['kind','committee'].includes(k)) ||
      query.getAll('kind').length>1 || query.getAll('committee').length>1 ||
      !['','budget'].includes(kind) || (committee && !committees.includes(committee)))
    return new Response('不支援的訂閱分類',{status:400})
  try {
    const source=await serve(env,'agenda')
    if (!source.ok) throw Error('議案來源暫時無法使用')
    const body=makeRSS(await source.json(),{kind,committee})
    const headers={'Content-Type':'application/rss+xml; charset=utf-8','Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff'}
    for (const name of ['X-Snapshot','X-Agenda-Stale'])
      if (source.headers.has(name)) headers[name]=source.headers.get(name)
    return new Response(body,{headers})
  } catch {
    // 來源故障不能回傳空 feed，否則閱讀器會把故障誤認為沒有更新。
    return new Response('RSS 暫時無法取得，請稍後重試。',{status:503,headers:{'Cache-Control':'no-store','Retry-After':'300'}})
  }
}
