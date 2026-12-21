import {serveShareShard,shareShardNames} from '../../scripts/share-snapshot.mjs'
export function onRequestGet({env,request}) {
  const url=new URL(request.url),query=url.searchParams,key=query.get('shard')
  if(!shareShardNames.includes(key) || [...query.keys()].some(k=>!['shard','verify'].includes(k)) ||
    ['shard','verify'].some(k=>query.getAll(k).length>1) || (query.has('verify')&&!/^\d+$/.test(query.get('verify'))))
    return new Response('不支援的分享分片',{status:400})
  return serveShareShard(env,key,url.origin)
}
