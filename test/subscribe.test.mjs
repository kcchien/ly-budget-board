import {test} from 'node:test'
import assert from 'node:assert/strict'
import {onRequestGet,onRequestPost} from '../functions/api/subscribe.js'

function browser() {
  const origin='https://site.example'
  const store=new Map()
  const env={SUBS:{
    async put(key,value,options){
      assert.equal(options.expirationTtl,90*86400)
      store.set(key,JSON.parse(value))
    },
    get:key=>store.get(key),
    delete:key=>store.delete(key),
  }}
  function call({cookie='',query='',body,headers={}}={}) {
    const post=body!==undefined
    const request=new Request(origin+'/api/subscribe'+query,{
      method:post?'POST':'GET',
      headers:{cookie,'X-Watch':'1',...(post?{origin,'content-type':'application/json',
        'content-length':String(Buffer.byteLength(body))}:{}),...headers},
      body,
    })
    return (post?onRequestPost:onRequestGet)({env,request})
  }
  return {call,store}
}

test('兩個瀏覽器分開儲存，清單不進快取，取消全部即刪除副本及 Cookie',async()=>{
  const {call,store}=browser()
  const write=async item=>{
    const r=await call({body:JSON.stringify({items:[item]})})
    assert.equal(r.status,200)
    const set=r.headers.get('Set-Cookie')
    assert.match(set,/^__Host-lybb=[a-f0-9]{64}; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=7776000$/)
    assert.doesNotMatch(set,/Domain=/i)
    const cookie=set.split(';')[0]
    assert.ok(![...store.keys()].some(key=>key.includes(cookie.split('=')[1])))
    assert.deepEqual(await r.json(),{ok:true,count:1})
    return cookie
  }
  const read=async cookie=>{
    const r=await call({cookie})
    assert.match(r.headers.get('Cache-Control'),/no-store/)
    return (await r.json()).items
  }
  const first=await write('租金補貼')
  const second=await write('交通委員會')
  assert.notEqual(first,second)
  assert.deepEqual(await read('other=1; '+first),['租金補貼'])
  assert.deepEqual(await read(second),['交通委員會'])
  assert.deepEqual(await read(),[])
  const r=await call({cookie:first,body:'{"items":[]}'})
  assert.match(r.headers.get('Set-Cookie'),/Max-Age=0$/)
  assert.deepEqual(await read(first),[])
  assert.deepEqual(await read(second),['交通委員會'])
  assert.equal(store.size,1)
})

test('封鎖舊版代碼、跨站寫入、錯誤格式與過量內容，不碰舊清單',async()=>{
  const {call,store}=browser()
  store.set('sub:old',['舊清單'])
  const body='{"items":["測試"]}'
  assert.equal((await call({query:'?id=old'})).status,400)
  assert.deepEqual((await (await call({cookie:'__Host-lybb=old'})).json()).items,[])
  assert.equal((await call({body:'{"id":"old","items":[]}'})).status,400)
  for(const headers of [{origin:'https://other.example'},{origin:''},{'X-Watch':''}])
    assert.equal((await call({headers,body})).status,403)
  assert.equal((await call({body,headers:{'content-type':'text/plain'}})).status,415)
  assert.equal((await call({body,headers:{'content-length':'65537'}})).status,413)
  for(const bad of ['{','null','{}','{"items":[false]}',JSON.stringify({items:['a'.repeat(257)]}),JSON.stringify({items:Array(101).fill('x')})])
    assert.equal((await call({body:bad})).status,400)
  assert.deepEqual([...store],[['sub:old',['舊清單']]])
})
