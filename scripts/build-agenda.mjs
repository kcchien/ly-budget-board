import {writeFile} from 'node:fs/promises'
import {collectAgenda} from './agenda.mjs'

// 只重用本站最近一次通過全屆筆數、案號與欄位檢查的結果，不改寫原擷取日。
async function recentSnapshot() {
  if (process.env.GITHUB_REF !== 'refs/heads/beta') return
  try {
    const r = await fetch('https://beta.ly-budget-board.pages.dev/api/agenda', {
      redirect:'error', signal:AbortSignal.timeout(20000),
    })
    if (!r.ok || r.headers.has('X-Agenda-Stale')) return
    const data = await r.json()
    const age = Date.now() - Date.parse(data.at)
    if (!(age >= 0 && age < 43200000) || !data.rows?.length) return
    if (!data.rows.every(a => /^\d{15}$/.test(a.id) && a.type && a.title && a.status && a.org &&
      Array.isArray(a.units) && Array.isArray(a.proposers) && 'room' in a)) return
    if (new Set(data.rows.map(a=>a.id)).size !== data.rows.length) return
    console.log('沿用 Beta 已查核的議案清單')
    return data
  } catch (error) {
    console.warn('無法讀取近期清單，改查 LYAPI', String(error))
  }
}
const data = await recentSnapshot() || await collectAgenda()
console.log(data.at, data.rows.length, '議案')
await writeFile('public/agenda.json', JSON.stringify(data))

// 靜態備份可在來源故障或本機預覽時使用。
const {makeBrief} = await import('./brief.mjs')
const {collectNews} = await import('./news.mjs')
const {collectCalendar} = await import('./calendar.mjs')
const [news,calendar] = await Promise.all([collectNews(),collectCalendar().catch(()=>null)])
const brief = makeBrief(data,news,calendar)
console.log('議題', brief.topics.length, '新聞來源', brief.sources.filter(s=>s.ok).length, '預報', brief.meetings.length)
await writeFile('public/brief.json',JSON.stringify(brief))
