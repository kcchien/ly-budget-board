import {serve} from '../../scripts/publication.mjs'
import {shareTarget,shareModel,sharePage,shareLinks} from '../../scripts/share.mjs'
import {renderSharePNG} from '../../scripts/share-image.mjs'

let glyphs
async function asset(env,origin,path) {
  const response=await env.ASSETS.fetch(new Request(origin+path))
  if (!response.ok) throw Error('分享素材無法讀取')
  return response
}
export async function onRequestGet({request,env,params}) {
  const url=new URL(request.url)
  const parts=Array.isArray(params.path)?params.path:String(params.path || '').split('/')
  const [kind,id,file]=parts
  const target=shareTarget(kind,id || '')
  if (!target || parts.length>3 || (file && !['image.png','data.json'].includes(file))) return new Response('找不到這張分享卡',{status:404})
  // 只使用本站 origin 與固定公開資產，不採用任何訪客提供的網址。
  const origin=url.origin
  const headers={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}
  try {
    const catalog=await (await asset(env,origin,'/share-catalog.json')).json()
    let agenda=null,comparison=null,stale=false
    if(kind==='agenda') {
      let response
      try { response=await serve(env,'agenda') } catch {}
      if (!response?.ok) {response=await asset(env,origin,'/agenda.json');stale=true}
      stale ||= response.headers.has('X-Agenda-Stale')
      agenda=await response.json()
      try {comparison=await (await serve(env,'status')).json()} catch {}
    }
    const model=shareModel(target,catalog,agenda,Date.now(),stale,comparison)
    if (!model) return new Response('本次資料查無這張卡片，請回看板查詢。',{status:404,headers})
    if(file==='data.json') return Response.json({...model,...shareLinks(model,origin)},{headers})
    if(file==='image.png') {
      glyphs ||= asset(env,origin,'/share-glyphs.bin.gz').then(r=>r.body.pipeThrough(new DecompressionStream('gzip'))).then(stream=>new Response(stream).arrayBuffer()).then(buffer=>new Uint8Array(buffer)).catch(error=>{glyphs=null;throw error})
      return new Response(await renderSharePNG(model,await glyphs),{headers:{...headers,'content-type':'image/png'}})
    }
    return new Response(sharePage(model,origin),{headers:{...headers,'content-type':'text/html; charset=utf-8',
      'content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"}})
  } catch {
    return new Response('分享資料暫時無法載入，請回看板查詢或稍後再試。',{status:503,headers})
  }
}
