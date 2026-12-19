import { collectAgenda } from '../../scripts/agenda.mjs'

// 每 12 小時首次查閱時更新。整屆核對成功才替換快取。
export async function onRequestGet({env}) {
  const key = 'agenda:11:v1'
  const prior = await env.SUBS.getWithMetadata(key, 'stream')
  const headers = {'content-type':'application/json; charset=utf-8','cache-control':'public, max-age=300'}
  if (prior.value && Date.now() - Date.parse(prior.metadata.at) < 43200000)
    return new Response(prior.value, {headers})
  try {
    const data = await collectAgenda()
    const body = JSON.stringify(data)
    await env.SUBS.put(key, body, {metadata: {at:data.at}})
    return new Response(body, {headers})
  } catch (error) {
    console.error(String(error))
    if (prior.value) return new Response(prior.value, {headers: {...headers, 'X-Agenda-Stale':'1'}})
    return Response.json({ok:false}, {status:503})
  }
}
