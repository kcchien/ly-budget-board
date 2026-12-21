import {indexKey,snapshotKey,nextRun,grace,checksum} from './publication.mjs'

// 每日正常發布至多 10 次，新增 240 次 KV 寫入；不為每一案建立 KV 項目。
export const shareShardCount=24
export const shareShardLimit=512*1024
export const shareShardNames=Array.from({length:shareShardCount},(_,i)=>'share-'+i.toString(16).padStart(2,'0'))
export function shareShardName(id) {
  let hash=2166136261
  for(const char of String(id)) hash=Math.imul(hash^char.charCodeAt(0),16777619)>>>0
  hash=(hash^(hash>>>16))>>>0
  return shareShardNames[hash%shareShardCount]
}
export function makeShareBundle(agenda,status) {
  if(!Array.isArray(agenda?.rows) || !Number.isFinite(Date.parse(agenda.at)) || !Array.isArray(status?.check?.differences)) throw Error('分享快照缺少議案或同批來源核對')
  const different=new Set(status.check.differences.map(row=>row.id))
  const shards=Object.fromEntries(shareShardNames.map(key=>[key,{format:1,at:agenda.at,rows:[],different:[]}]))
  for(const row of agenda.rows) {
    const shard=shards[shareShardName(row.id)]
    const {id,title,type,session,date,status}=row
    shard.rows.push({id,title,type,session,date,status})
    if(different.has(id)) shard.different.push(id)
  }
  return Object.fromEntries(Object.entries(shards).map(([key,value])=>{
    const raw=JSON.stringify(value)
    if(new TextEncoder().encode(raw).length>shareShardLimit) throw Error('分享分片超過大小上限')
    return [key,raw]
  }))
}
export const validShareManifest=info=>info?.format===1 && info.shards===shareShardCount && shareShardNames.every(key=>/^[a-f0-9]{64}$/.test(info.hashes?.[key]))
const failure=()=>new Response('分享資料暫時無法取得，請稍後重試。',{status:503,headers:{'Cache-Control':'no-store'}})
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
export async function serveShareShard(env,key,origin) {
  if(!shareShardNames.includes(key)) return new Response('不支援的分享分片',{status:400})
  try {
    if(env.PUBLIC_DATA_ORIGIN) {
      const response=await fetch(new URL('/api/share?shard='+key,env.PUBLIC_DATA_ORIGIN),{redirect:'manual',signal:AbortSignal.timeout(20000)})
      if(response.ok && response.headers.get('Content-Type')?.includes('json')) return response
      // 預覽先於正式部署時，舊站尚無分片端點。須查明仍是舊格式才可用明列備份。
      if(response.status===404 || response.ok && response.headers.get('Content-Type')?.includes('html')) {
        const health=await fetch(new URL('/api/health',env.PUBLIC_DATA_ORIGIN),{redirect:'manual',signal:AbortSignal.timeout(20000)})
        if(health.ok && !(await health.json()).current?.share) return await backupShareShard(env,key,origin)
      }
      return failure()
    }
    const state=await env.SUBS.get(indexKey,'json')
    for(const version of [state?.current,state?.previous]) {
      if(!validShareManifest(version?.share)) continue
      const body=await env.SUBS.get(snapshotKey(version.id,key),'stream')
      if(!body) continue
      const result={...headers,'X-Snapshot':version.id,'X-Share-SHA256':version.share.hashes[key]}
      if(version!==state.current || state.failure || Date.now()>nextRun(version.at)+grace) result['X-Agenda-Stale']='1'
      return new Response(body,{headers:result})
    }
    // 新格式缺檔即失敗；只有尚未轉版的舊發布，才明列使用本次部署的備份。
    if(state?.current?.share) return failure()
    return await backupShareShard(env,key,origin)
  } catch {return failure()}
}
export async function readShareShard(response) {
  if(!response.ok) throw Error('分享快照無法讀取')
  const reader=response.body.getReader(),chunks=[]
  let size=0
  for(;;) {
    const {value,done}=await reader.read()
    if(done) break
    size+=value.length
    if(size>shareShardLimit) {await reader.cancel();throw Error('分享分片超過大小上限')}
    chunks.push(value)
  }
  const raw=new Uint8Array(size)
  let offset=0
  for(const chunk of chunks) {raw.set(chunk,offset);offset+=chunk.length}
  if(await checksum(raw)!==response.headers.get('X-Share-SHA256')) throw Error('分享分片與發布版本不符')
  const shard=JSON.parse(new TextDecoder().decode(raw))
  if(shard.format!==1 || !Number.isFinite(Date.parse(shard.at)) || !Array.isArray(shard.rows) || !Array.isArray(shard.different)) throw Error('分享分片格式不符')
  return {agenda:{at:shard.at,rows:shard.rows},comparison:{check:{differences:shard.different.map(id=>({id}))}},stale:response.headers.has('X-Agenda-Stale')}
}

async function backupShareShard(env,key,origin) {
  const manifest=await env.ASSETS.fetch(new Request(new URL('/share-backup/index.json',origin)))
  if(!manifest.ok) return failure()
  const info=await manifest.json()
  if(!validShareManifest(info) || !Number.isFinite(Date.parse(info.at)) || Date.parse(info.at)>Date.now()) return failure()
  const source=await env.ASSETS.fetch(new Request(new URL('/share-backup/'+key+'.json',origin)))
  if(!source.ok || !source.headers.get('Content-Type')?.includes('json')) return failure()
  return new Response(source.body,{headers:{...headers,'X-Snapshot':'backup:'+info.at,'X-Share-SHA256':info.hashes[key],'X-Share-Backup':'1','X-Agenda-Stale':'1'}})
}
