export const indexKey = 'publication:v1'
export const feeds = ['agenda','status','brief']
export const snapshotKey = (id,name) => 'snapshot:'+id+':'+name
export const period = 3*3600000
export const grace = 15*60000
export const nextRun = at => {
  const ms=Date.parse(at)
  // 台北 05:48 必跑一次，即使距離前一次成功未滿三小時。
  const morning = Date.parse(at.slice(0,10)+'T21:48:00Z')
  const midnight = Date.parse(at.slice(0,10)+'T16:00:00Z')
  return Math.min(ms+period, ...[morning,midnight].map(t=>t>ms?t:t+86400000))
}

export async function checksum(raw) {
  const bytes = typeof raw==='string'?new TextEncoder().encode(raw):raw
  const hash = await crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')
}

// issues 代表線上資料沒有照時間更新，每一頁都要提醒。
// notices 只影響一家新聞或個別紀錄，其他資料照常更新，留在健康頁。
export function alerts(state,now=Date.now()) {
  const issues=[]
  const notices=[]
  if (!state?.current) issues.push('還沒有通過檢查的資料')
  if (state?.failure) issues.push(state.failure)
  const current=state?.current
  if (current) {
    if (now > nextRun(current.at)+grace) issues.push('已超過預定更新時間 15 分鐘')
    if (!current.verified && now>Date.parse(current.at)+grace) issues.push('尚未完成發布後核對')
    if (current.news < current.sources)
      for (const name of current.missingNews || ['部分新聞來源']) notices.push(name+'無可用標題')
    notices.push(...current.review || [])
  }
  return {issues,notices}
}

// 預覽站只讀正式站公開資料，不帶入訪客的查詢參數、Cookie 或關注識別碼。
export async function readPublicData(origin,name) {
  if (name!=='health' && !feeds.includes(name)) throw Error('非公開資料')
  const response = await fetch(origin+'/api/'+name,{redirect:'manual',signal:AbortSignal.timeout(20000)})
  return response.ok ? response : Response.json({ok:false},{status:502})
}

// 後端只回傳固定名稱的公開資料，不能依網址任意讀取 KV。
export async function serve(env,name) {
  if (env.PUBLIC_DATA_ORIGIN) return readPublicData(env.PUBLIC_DATA_ORIGIN,name)
  const db = env.SUBS
  const state=await db.get(indexKey,'json')
  for (const version of [state?.current,state?.previous]) {
    if (!version) continue
    const data=await db.get(snapshotKey(version.id,name),'stream')
    if (!data) continue
    const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','X-Snapshot':version.id}
    if (state.current.id!==version.id || state.failure || Date.now()>nextRun(version.at)+grace)
      headers['X-Agenda-Stale']='1'
    return new Response(data,{headers})
  }
  return Response.json({ok:false},{status:503})
}
