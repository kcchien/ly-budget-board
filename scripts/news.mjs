// 僅擷取原站提供的標題、日期和文章連結。公視使用 Atom，日期代表更新時間。
const feeds = [
  ['中央通訊社', 'https://feeds.feedburner.com/rsscna/politics', /^https:\/\/www\.cna\.com\.tw\/news\/aipl\/\d+\.aspx$/],
  ['公視新聞網', 'https://news.pts.org.tw/xml/newsfeed.xml', /^https:\/\/news\.pts\.org\.tw\/article\/\d+$/],
  ['自由時報', 'https://news.ltn.com.tw/rss/politics.xml', /^https:\/\/news\.ltn\.com\.tw\/news\/politics\/(?:breakingnews|paper)\/\d+$/],
]
export const newsSourceCount = feeds.length

const entities = {amp:'&', quot:'"', apos:"'", lt:'<', gt:'>'}
function field(value = '') {
  const text = value.trim()
  if (text.startsWith('<![CDATA[') && text.endsWith(']]>')) return text.slice(9, -3).trim()
  return text.replace(/&(amp|quot|apos|lt|gt|#\d{1,7}|#x[\da-fA-F]{1,6});/g, (_, key) => {
    if (key in entities) return entities[key]
    const n = key[1] === 'x' ? parseInt(key.slice(2),16) : Number(key.slice(1))
    return n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '�'
  })
}

const taipei = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Taipei'})

export async function collectNews(request = fetch, now = new Date()) {
  const start = taipei.format(now.getTime() - 6 * 86400000)
  const results = await Promise.all(feeds.map(async ([name, url, valid]) => {
    const articles = new Map()
    try {
      const response = await request(url, {redirect:'manual', signal:AbortSignal.timeout(8000)})
      if (!response.ok) throw Error('讀取失敗')
      const xml = await response.text()
      if (xml.length > 1_000_000 || !/<\/(rss|feed)>/i.test(xml)) throw Error('格式不符')
      for (const [,tag,item] of xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
        // 不憑報導主題判斷媒體背景。另標來源或標明轉載的稿件不列入。
        if (/<source\b/i.test(item) || /授權轉載|本文轉載|轉載自|[【（\[]轉載|供稿|合作媒體/.test(field(item))) continue
        const atom = tag === 'entry'
        const title = field(item.match(/<title>([\s\S]*?)<\/title>/)?.[1])
        const href = field(atom ? item.match(/<id>([^<]+)<\/id>/)?.[1] : item.match(/<link>([\s\S]*?)<\/link>/)?.[1])
        const time = field(atom ? item.match(/<updated>([^<]+)<\/updated>/)?.[1] : item.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1])
        if (!valid.test(href) || !title || title.length > 300 || /[<>\x00-\x1f]/.test(title)) continue
        // 不讓主機所在時區替未標明時區的時間決定日期。
        if (!/(?:Z|GMT|[+-]\d\d:?\d\d)$/i.test(time)) continue
        const stamp = Date.parse(time)
        if (!Number.isFinite(stamp) || stamp > now.getTime()) continue
        const date = taipei.format(stamp)
        if (date >= start) articles.set(href, {name, title, url:href, date})
      }
      return [...articles.values()]
    } catch {
      return []
    }
  }))
  return {
    at:now.toISOString(),
    sources:feeds.map(([name,url],i) => ({name,url,ok:results[i].length > 0})),
    articles:results.flat().sort((a,b) => b.date.localeCompare(a.date)),
  }
}

// 來源通常只提供最新幾十篇。保留七天內曾讀到的標題，沿用前再檢查目前收錄範圍。
export function newsWindow(news,previous=[]) {
  const start=taipei.format(Date.parse(news.at)-6*86400000)
  const end=taipei.format(Date.parse(news.at))
  const byUrl=new Map()
  for (const a of [...previous,...news.articles]) {
    if (a.date>=start && a.date<=end && feeds.some(([name,,valid])=>a.name===name && valid.test(a.url)))
      byUrl.set(a.url,a)
  }
  return [...byUrl.values()].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3000)
}
