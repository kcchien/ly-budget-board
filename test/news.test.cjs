const {test} = require('node:test')
const assert = require('node:assert/strict')

const now = new Date('2026-12-19T01:00:00+08:00')
function cna(id, date, title='原標題') {
  return `<item><title>${title}</title><link>https://www.cna.com.tw/news/aipl/${id}.aspx</link><pubDate>${date}</pubDate></item>`
}

test('新聞只收台北當日及前六天，來源各取一次，單一失效不影響其他來源', async () => {
  const {collectNews} = await import('../scripts/news.mjs')
  const seen = []
  const result = await collectNews(async (url,options) => {
    assert.equal(options.redirect,"manual")
    seen.push(url)
    if (url.endsWith('/politics')) return new Response(`<rss><channel>
      ${cna(100,'Sat, 12 Dec 2026 16:00:00 GMT','第七天 &amp; &#x5831;導')}
      ${cna(101,'Sat, 12 Dec 2026 15:59:59 GMT')}
      ${cna(102,'Sat, 19 Dec 2026 01:00:01 +0800')}
      ${cna(103,'無日期')}
      ${cna(104,'Fri, 18 Dec 2026 12:00:00')}
    </channel></rss>`)
    if (url.includes('pts.org.tw')) return new Response(`<feed><entry>
      <title><![CDATA[公視 & 政治]]></title><id>https://news.pts.org.tw/article/999</id>
      <updated>2026-12-18T17:00:00Z</updated></entry></feed>`)
    if (url.includes('ltn.com.tw')) return new Response('temporarily unavailable', {status:503})
    return new Response('<html>暫停服務</html>')
  }, now)
  assert.equal(result.at, now.toISOString())
  assert.equal(seen.length, 3)
  assert.equal(new Set(seen).size, seen.length)
  assert.deepEqual(result.sources.filter(x => x.ok).map(x => x.name), ['中央通訊社','公視新聞網'])
  assert.deepEqual(result.articles, [
    {name:'公視新聞網',title:'公視 & 政治',url:'https://news.pts.org.tw/article/999',date:'2026-12-19'},
    {name:'中央通訊社',title:'第七天 & 報導',url:'https://www.cna.com.tw/news/aipl/100.aspx',date:'2026-12-13'},
  ])
})

test('新聞連結限原站文章並去重，不傳回圖片、作者、內文或惡意標記', async () => {
  const {collectNews} = await import('../scripts/news.mjs')
  const date = 'Fri,18 Dec 2026 18:00:00 +0800'
  const item = cna(104,date)
  const xml = `<rss>${item}${item}
    ${item.replace('https://','http://')}
    ${item.replace('.tw/', '.tw.evil.example/')}
    ${item.replace('.tw/', '.tw@evil.example/')}
    ${item.replace('.aspx','.aspx?redirect=untrusted')}
    ${cna(110,date).replace('</item>', '<source url="https://example.org">其他來源</source></item>')}
    ${cna(111,date).replace('</item>', '<description><![CDATA[本文轉載自其他媒體]]></description></item>')}
    ${cna(112,date).replace('</item>', '<author>合作供稿</author></item>')}
    ${cna(105,date,'&lt;img src=x&gt;')}
    ${cna(106,date,'<![CDATA[<script>]]>')}
    <item><title>標題</title><link><![CDATA[https://unreviewed.example/news/20261218/9001.htm]]></link>
    <pubDate>${date}</pubDate><author>測試</author><description>測試</description></item>
  </rss>`
  const result = await collectNews(async () => new Response(xml), now)
  assert.deepEqual(result.articles.map(x=>x.name),['中央通訊社'])
  assert.equal(JSON.stringify(result.articles).includes('測試'),false)
})

test('全部新聞源無法使用時保留各來源狀態，不填入示例新聞', async () => {
  const {collectNews} = await import('../scripts/news.mjs')
  const result = await collectNews(async () => { throw Error('逾時') }, now)
  assert.ok(result.sources.every(s=>s.ok===false))
  assert.deepEqual(result.articles, [])
})

test('七天新聞保留移出來源清單的舊標題，排除過期、錯誤網域與重複網址',async()=>{
  const {newsWindow}=await import('../scripts/news.mjs')
  const a={date:'2026-12-13',title:'原標題',url:'https://www.cna.com.tw/news/aipl/100.aspx',name:'中央通訊社'}
  const b={...a,url:'https://www.cna.com.tw/news/aipl/200.aspx'}
  const old=[a,b,{...a,date:'2026-12-12',url:'https://www.cna.com.tw/news/aipl/300.aspx'},{...a,url:'https://example.test/'}]
  const update={...a,date:'2026-12-19',title:'新標題'}
  assert.deepEqual(newsWindow({at:'2026-12-19T00:00:00Z',articles:[update]},old),[update,b])
})
