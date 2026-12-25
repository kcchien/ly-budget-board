import test from 'node:test'
import {makeShareBundle} from '../scripts/share-snapshot.mjs'
import {checksum} from '../scripts/publication.mjs'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import vm from 'node:vm'
import {gunzipSync,inflateSync} from 'node:zlib'
import {shareTarget,shareModel,shareLinks,sharePage} from '../scripts/share.mjs'
import {renderSharePNG,wrapText} from '../scripts/share-image.mjs'
import {fitsShareHeading,shareHeading,supportedShareText} from '../scripts/share-heading.mjs'
import {onRequestGet} from '../functions/share/[[path]].js'
import {site} from '../scripts/rss.mjs'
const context={window:{}}
vm.runInNewContext(await readFile(new URL('../public/data.js',import.meta.url),'utf8'),context)
const board=context.window.BOARD
const catalog={asOf:board.asOf,reviewedAt:board.reviewedAt,bills:board.bills,committees:board.committees}
const id='202110273310000',at='2026-12-21T00:00:00Z'
const row={id,title:'測試完整長案名'.repeat(120)+'<script>alert(1)</script>',status:'交付審查',type:'法律案',session:6,date:'2026-12-18'}
const agenda={at,rows:[row]},now=Date.parse(at)+1000
const model=shareModel(shareTarget('agenda',id),catalog,agenda,now)

test('公開網址只接受三種已知類型與有效代號',()=>{
  assert.equal(shareTarget('saved','個人關注'),null)
  for (const bad of ['../health','abc?token=123','123','202110273310000/','<script>']) assert.equal(shareTarget('agenda',bad),null)
  assert.equal(shareTarget('board','116-general').hash,'#board/116-general')
  assert.equal(shareTarget('committees','finance').path,'/share/committees/finance')
  assert.equal(shareModel(shareTarget('agenda',id),catalog,{rows:[]}),null)
  assert.equal(shareModel(shareTarget('board','missing'),catalog,agenda),null)
})
test('所有預算與委員會都可分享，歷史日期明列，不帶名單',()=>{
  for(const [kind,rows] of [['board',board.bills],['committees',board.committees]]) {
    for(const row of rows) {
      const value=shareModel(shareTarget(kind,row.slug),catalog,agenda,now)
      assert.ok(value.title && value.date)
      assert.match(value.warning,/整理/)
      assert.equal(value.fresh,false)
      assert.equal(value.conveners,undefined)
      assert.equal(value.members,undefined)
    }
  }
})
test('預算逾期天數固定依整理日與公務三讀日計算，不當作即時數字',()=>{
  assert.match(shareModel(shareTarget('board','116-general'),catalog,agenda,now).cardNote,/2026-12-24 逾期 24 天/)
  assert.match(shareModel(shareTarget('board','115-general'),catalog,agenda,now).cardNote,/晚 257 天三讀/)
  assert.ok(!shareModel(shareTarget('board','116-affiliated'),catalog,agenda,now).cardNote.includes('逾期'))
})
test('議案保留完整案名，過時與備份不冒充最新資料',()=>{
  assert.equal(model.title,row.title)
  assert.equal(shareModel(shareTarget('agenda',id),catalog,{...agenda,at:'2026-12-20T16:01:00Z'},now).date,'2026-12-21')
  assert.match(model.state,/來源記載/)
  for(const [time,stale] of [[now+5*3600000,false],[now,true],[now-5000,false]]) {
    const old=shareModel(shareTarget('agenda',id),catalog,agenda,time,stale)
    assert.equal(old.fresh,false)
    assert.match(old.state,/歷史紀錄/)
    assert.match(old.warning,/更新未確認/)
  }
})
test('一般議案以完整短案名辨識，複製與平台文字保留類別及案號',()=>{
  for(const title of ['國民年金法修正草案','「國家鐵道博物館設置條例草案」，請審議案。','法'.repeat(40)]) {
    const short=shareModel(shareTarget('agenda',id),catalog,{at,rows:[{...row,title}]},now)
    assert.equal(short.heading,title)
    assert.equal(wrapText(short.heading,20).length<=2,true)
    const links=shareLinks(short,'https://example.test')
    assert.ok(links.text.includes(title+'\n法律案（案號 '+id+'）'))
    assert.equal(new URL(links.threads).searchParams.get('text'),links.text)
    assert.equal(new URL(links.line).searchParams.get('text'),links.text)
    assert.ok(!links.text.includes('這件議案進行到哪裡'))
  }
})
test('長案名與不支援字形不截字，改用來源類別，分享頁仍保留全名',()=>{
  for(const title of ['法'.repeat(41),'國民年金法'.repeat(20),'𠮷野法修正草案','鿿字法修正草案','修法🙂','法\n案']) {
    const value=shareModel(shareTarget('agenda',id),catalog,{at,rows:[{...row,title}]},now)
    assert.equal(value.title,title)
    assert.equal(value.heading,'法律案｜完整案名請見詳情')
    assert.ok(supportedShareText(value.heading))
    assert.ok(sharePage(value,'https://example.test').includes(title))
    const text=shareLinks(value,'https://example.test').text
    assert.ok(text.includes(value.heading+'\n法律案（案號 '+id+'）'))
    assert.ok(!text.includes('預算卡'))
    assert.ok(!text.includes(title))
  }
  assert.equal(fitsShareHeading('法'.repeat(40)),true)
  assert.equal(fitsShareHeading('法'.repeat(41)),false)
  assert.equal(supportedShareText('𠮷'),false)
  assert.equal(supportedShareText('鿿'),false)
  assert.equal(supportedShareText('\u0080'),false)
  assert.equal(shareHeading('agenda','𠮷','類別🙂'),'議案｜完整案名請見詳情')
  assert.equal(shareHeading('committees','委'.repeat(41)),'委員會｜完整名稱請見詳情')
  assert.equal(shareHeading('board','預'.repeat(41)),'預算教學卡｜完整名稱請見詳情')
})
test('實際 PNG 會隨短案名改變，超長或缺字的議案標題使用同一辨識後備',async()=>{
  const glyphs=gunzipSync(await readFile(new URL('../public/share-glyphs.bin.gz',import.meta.url)))
  const make=title=>shareModel(shareTarget('agenda',id),catalog,{at,rows:[{...row,title}]},now)
  const render=async value=>Buffer.from(await (await renderSharePNG(value,glyphs)).arrayBuffer())
  const short=make('國民年金法修正草案')
  assert.notDeepEqual(await render(short),await render(make('就業保險法修正草案')))
  const fallback=make('法'.repeat(41))
  assert.notDeepEqual(await render(short),await render(fallback))
  assert.deepEqual(await render(fallback),await render({...fallback,heading:'法律案｜完整案名請見詳情'}))
  assert.deepEqual(await render({...fallback,heading:'𠮷野法'}),await render(fallback))
  assert.deepEqual(await render({...fallback,heading:'法'.repeat(41)}),await render(fallback))
})
test('公報核對與來源差異沿用看板判讀，後續新紀錄不被舊決議覆蓋',()=>{
  const reviewed={...row,id:'212110273310000',title:'普發現金',type:'一般提案',status:'排入院會(討論事項)',date:'2026-12-22'}
  const target=shareTarget('agenda',reviewed.id)
  assert.match(shareModel(target,catalog,{at,rows:[reviewed]},now).state,/通過先予動支/)
  reviewed.date='2026-12-25'
  assert.match(shareModel(target,catalog,{at,rows:[reviewed]},now).state,/排入院會/)
  const different=shareModel(shareTarget('agenda',id),catalog,agenda,now,false,{check:{differences:[{id}]}})
  assert.match(different.state,/來源不同，待核對/)
})
test('平台連結正確編碼且不包含個人查詢與 Cookie',()=>{
  const links=shareLinks(model,'https://example.test')
  assert.equal(links.url,'https://example.test/share/agenda/'+id)
  assert.equal(new URL(links.line).searchParams.get('url'),links.url)
  assert.equal(new URL(links.threads).searchParams.get('text'),links.text)
  assert.equal(new URL(links.threads).searchParams.get('url'),links.url)
  assert.ok(!links.text.includes(row.title))
  assert.ok(!JSON.stringify(links).includes('subsid'))
})
test('不執行 JavaScript 的社群爬蟲能取得對應 OG 與 PNG 宣告',()=>{
  const page=sharePage(model,'https://example.test')
  assert.ok(page.includes('property="og:image" content="https://example.test/share/agenda/'+id+'/image.png"'))
  assert.match(page,/og:image:type" content="image\/png/)
  assert.match(page,/og:image:width" content="1200/)
  assert.match(page,/og:image:height" content="630/)
  assert.match(page,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/)
  assert.ok(!page.includes('<script>alert(1)</script>'))
  assert.ok(page.includes('href="/#agenda/'+id+'"'))
  assert.ok(page.includes(row.title.replace('<script>','&lt;script&gt;').replace('</script>','&lt;/script&gt;')))
})
test('首頁預覽標籤與網頁標題一致，圖檔是完整的 1200 × 630 PNG，圖上沒有日期或數字',async()=>{
  const file=path=>readFile(new URL('../'+path,import.meta.url))
  const html=(await file('public/index.html')).toString()
  const meta=name=>html.match(new RegExp('<meta\\s+(?:property|name)="'+name+'"\\s+content="([^"]+)"'))?.[1]
  assert.equal(meta('og:title'),html.match(/<title>([^<]+)</)[1])
  assert.equal(meta('og:description'),meta('description'))
  assert.equal(meta('og:url'),site+'/')
  assert.equal(meta('twitter:card'),'summary_large_image')
  assert.ok(meta('og:image').startsWith(site+'/'))
  const png=await file('public'+meta('og:image').slice(site.length))
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1200,630])
  assert.deepEqual([meta('og:image:type'),meta('og:image:width'),meta('og:image:height')],['image/png','1200','630'])
  assert.equal(png.toString('ascii',png.length-8,png.length-4),'IEND')
  const words=(await file('docs/og.html')).toString().match(/<div class="hero">[\s\S]*/)[0].replace(/<[^>]+>/g,'')
  assert.match(words,/國會進行式/)
  assert.doesNotMatch(words,/\d/)
})
test('圖卡是可解碼 1200 × 630 PNG，完整換行且不帶長案名片段',async()=>{
  const glyphs=gunzipSync(await readFile(new URL('../public/share-glyphs.bin.gz',import.meta.url)))
  const image=new Uint8Array(await (await renderSharePNG(model,glyphs)).arrayBuffer())
  assert.deepEqual([...image.slice(0,8)],[137,80,78,71,13,10,26,10])
  const view=new DataView(image.buffer)
  assert.equal(view.getUint32(16),1200);assert.equal(view.getUint32(20),630)
  let offset=8,pixels
  while(offset<image.length) {
    const len=view.getUint32(offset),type=new TextDecoder().decode(image.slice(offset+4,offset+8))
    if(type==='IDAT') pixels=inflateSync(image.slice(offset+8,offset+8+len))
    offset+=12+len
  }
  assert.equal(image[24],2)
  assert.equal(pixels.length,(1+1200/4)*630)
  assert.deepEqual(wrapText('完整案名不截斷',3),['完整案','名不截','斷'])
})
const backup=makeShareBundle(agenda,{check:{differences:[]}})
const backupInfo={format:1,shards:24,at,hashes:Object.fromEntries(await Promise.all(Object.entries(backup).map(async([key,raw])=>[key,await checksum(raw)])))}
function environment(extra={}) {
  const assets={
    '/share-catalog.json':JSON.stringify(catalog),'/agenda.json':JSON.stringify(agenda),
    '/share-glyphs.bin':readFile(new URL('../public/share-glyphs.bin.gz',import.meta.url)).then(gunzipSync),
    '/share-backup/index.json':JSON.stringify(backupInfo),
    ...Object.fromEntries(Object.entries(backup).map(([key,raw])=>['/share-backup/'+key+'.json',raw])),
  }
  return {SUBS:{get:async()=>null},ASSETS:{fetch:async request=>{
    const path=new URL(request.url).pathname
    if(!Object.hasOwn(assets,path)) return new Response('missing',{status:404})
    return new Response(await assets[path],{headers:{'Content-Type':path.endsWith('.json')?'application/json':'application/octet-stream'}})
  }},...extra}
}
test('Pages 函式在無 KV 時沿用備份，圖片端點回傳真正 PNG',async()=>{
  const env=environment()
  const get=parts=>onRequestGet({env,request:new Request('https://example.test/share/'+parts.join('/')+'?private=secret'),params:{path:parts}})
  const html=await get(['agenda',id])
  assert.equal(html.status,200);assert.equal(html.headers.get('cache-control'),'no-store')
  assert.ok(!(await html.text()).includes('secret'))
  const data=await get(['agenda',id,'data.json'])
  assert.equal((await data.json()).fresh,false)
  const image=await get(['board','116-general','image.png'])
  assert.equal(image.status,200);assert.equal(image.headers.get('content-type'),'image/png')
  assert.equal(new Uint8Array(await image.arrayBuffer())[0],137)
  assert.equal((await get(['saved','abc'])).status,404)
  assert.equal((await get(['board','missing'])).status,404)
  assert.equal((await get(['board','116-general','secret'])).status,404)
  assert.equal((await get(['board','116-general','image.png','extra'])).status,404)
})
test('缺少分享資產時清楚失敗，不回傳其他頁面作為圖卡',async()=>{
  const result=await onRequestGet({env:environment({ASSETS:{fetch:async()=>new Response('missing',{status:404})}}),request:new Request('https://example.test/share/board/116-general'),params:{path:['board','116-general']}})
  assert.equal(result.status,503)
  assert.match(await result.text(),/暫時無法載入/)
})

test('錯誤字形資料拒絕渲染，不產出空白假圖卡',async()=>{
  await assert.rejects(renderSharePNG(model,new Uint8Array(1)),/字形格式/)
})

test('低 CPU PNG 與既有四種圖卡逐像素相同且每張小於 190 KB',async()=>{
  const {createHash}=await import('node:crypto')
  const glyphs=gunzipSync(await readFile(new URL('../public/share-glyphs.bin.gz',import.meta.url)))
  // 雜湊由修復前的 8 位元 PNG 解碼像素取得，避免只比對新編碼自身。
  const fixtures=[{"model":{"kind":"agenda","category":"法律案","heading":"「國家鐵道博物館設置條例草案」，請審議案。","identity":"法律案（案號 202110267830000）","state":"來源記載：排入院會","cardNote":"審查完畢不等於三讀通過，請核對原文。","date":"2026-12-21","warning":"議案欄位可能晚於實際進度，請核對原文。"},"hash":"b8cae9268a6b4afb203f58d98393db35c3402aef8e5d4a437bb99808f4877829"},{"model":{"kind":"agenda","category":"法律案","heading":"法律案｜完整案名請見詳情","identity":"法律案（案號 203110157390000）","state":"來源記載：三讀","cardNote":"審查完畢不等於三讀通過，請核對原文。","date":"2026-12-21","warning":"議案欄位可能晚於實際進度，請核對原文。"},"hash":"3733d62f00591a9912d0b9dd5b9d32d1a1de4251e644a935ea64b086a98cb3fe"},{"model":{"kind":"board","category":"預算教學卡","heading":"116年度中央政府總預算案","identity":"預算教學卡（案號 301110233820000）","state":"整理進度：委員會審查中","cardNote":"公務預算：截至 2026-12-19 逾期 19 天","date":"2026-12-19","warning":"這是 2026-12-19 的整理，請開啟看板核對後續。"},"hash":"8a9fb921cf969cf9f9da4f859450ac5603c3bf5d31fdb0e3b73e53e36c1f1089"},{"model":{"kind":"committees","category":"委員會","heading":"財政委員會","identity":"第 11 屆第 6 會期委員會","state":"整理進度：部分已逐案討論，總預算尚未彙整","cardNote":"排入議程不代表已議決，請查會後紀錄。","date":"2026-12-20","warning":"這是 2026-12-20 的整理，請開啟看板核對後續。"},"hash":"724a732e8bdc5d735fb21ca9c98b46f53e28f24d4039b0f621c08a88bb8772c3"}]
  for(const fixture of fixtures) {
    const image=Buffer.from(await(await renderSharePNG(fixture.model,glyphs)).arrayBuffer())
    assert.ok(image.length<190000)
    assert.equal(image[24],2)
    let offset=8,packed
    while(offset<image.length) {
      const size=image.readUInt32BE(offset),type=image.subarray(offset+4,offset+8).toString()
      if(type==='PLTE') assert.deepEqual([...image.subarray(offset+8,offset+8+size)],[20,19,16,255,254,250,255,98,25])
      if(type==='IDAT') packed=inflateSync(image.subarray(offset+8,offset+8+size))
      offset+=size+12
    }
    const decoded=new Uint8Array(1200*630)
    for(let y=0;y<630;y++) {
      assert.equal(packed[y*301],0)
      for(let x=0;x<1200;x++) decoded[y*1200+x]=(packed[y*301+1+(x>>2)]>>((3-(x&3))*2))&3
    }
    assert.equal(createHash('sha256').update(decoded).digest('hex'),fixture.hash)
  }
})
