import {checksum} from '../../scripts/publication.mjs'

const lifetime = 90 * 86400
const cookieName = '__Host-lybb'
function reply(body, status = 200, cookie) {
  const headers = {'Cache-Control':'private, no-store'}
  if (cookie !== undefined)
    headers['Set-Cookie'] = cookieName+'='+cookie+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+(cookie ? lifetime : 0)
  return Response.json(body, {status,headers})
}

function session(request) {
  const value = (request.headers.get('Cookie') || '').split(/;\s*/)
    .find(part=>part.startsWith(cookieName+'='))?.slice(cookieName.length+1)
  return /^[a-f0-9]{64}$/.test(value || '') ? value : null
}

// 舊版識別碼曾出現在網址，不可憑它換取新版清單。
async function key(token) {
  return 'watch:v2:'+await checksum(token)
}

function check(request,env) {
  if (!env.SUBS) return reply({ok:false},503)
  const url = new URL(request.url)
  if (url.search) return reply({ok:false},400)
  const origin = request.headers.get('Origin')
  if (request.headers.get('X-Watch')!=='1' ||
      ((origin || request.method==='POST') && origin!==url.origin))
    return reply({ok:false},403)
}

export async function onRequestGet({request,env}) {
  const error = check(request,env)
  if (error) return error
  const token = session(request)
  const items = token ? await env.SUBS.get(await key(token),'json') : null
  return reply({ok:true,items:items ?? []})
}

export async function onRequestPost({request,env}) {
  const error = check(request,env)
  if (error) return error
  if (request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json')
    return reply({ok:false},415)
  const size = Number(request.headers.get('Content-Length'))
  if (!Number.isSafeInteger(size) || size<=0 || size>65536) return reply({ok:false},413)
  const body = await request.json().catch(()=>null)
  const items = body?.items
  if (!Array.isArray(items) || Object.keys(body).length!==1 || items.length>100 ||
      !items.every(item=>typeof item==='string' && item.trim() && item.length<=256))
    return reply({ok:false},400)

  let token = session(request)
  if (!items.length) {
    if (token) await env.SUBS.delete(await key(token))
    return reply({ok:true,count:0},200,'')
  }
  token ??= crypto.randomUUID().replaceAll('-','') + crypto.randomUUID().replaceAll('-','')
  await env.SUBS.put(await key(token),JSON.stringify(items),{expirationTtl:lifetime})
  return reply({ok:true,count:items.length},200,token)
}
