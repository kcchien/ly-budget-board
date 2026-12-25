import './build-share.mjs'
import {writeShareBackup} from './build-share-backup.mjs'
import {officialReport} from './official.mjs'
import {writeFile} from 'node:fs/promises'
import {writeRSSBackup} from './build-rss.mjs'
import {verifiedCalendar} from './calendar.mjs'
import {fullAgendaRequest} from './agenda-full-text.mjs'
import {collectAgenda} from './agenda.mjs'
import {checksum, readPublicData} from './publication.mjs'

// 預覽站的靜態備份也沿用正式站的同一批公開資料。
async function previewBackup() {
  const origin = 'https://ly-budget-board.pages.dev'
  const {current} = await (await readPublicData(origin,'health')).json()
  const age = Date.now()-Date.parse(current?.at)
  if (!(age>=0 && age<43200000)) throw Error('正式站資料時間異常')
  const files = await Promise.all(['agenda','brief','status'].map(async name=>{
    const response = await readPublicData(origin,name)
    const bytes = await response.arrayBuffer()
    if (!response.ok || response.headers.get('X-Snapshot')!==current.id ||
        await checksum(bytes)!==current.hashes[name]) throw Error(name+' 與正式站發布版本不符')
    return {name,bytes}
  }))
  for (const {name,bytes} of files.filter(f=>f.name!=='status')) await writeFile('public/'+name+'.json',new Uint8Array(bytes))
  // Beta 沒有背景排程。只在部署時核對一次，保留正式站原始回應與摘要。
  const {makeFocus}=await import('./focus.mjs')
  const {taipeiDay}=await import('./brief.mjs')
  const {collectNews}=await import('./news.mjs')
  const [{schedule},news]=await Promise.all([verifiedCalendar(),collectNews()])
  const agenda=JSON.parse(new TextDecoder().decode(files.find(f=>f.name==='agenda').bytes))
  await writeRSSBackup(agenda)
  await writeShareBackup(agenda,JSON.parse(new TextDecoder().decode(files.find(f=>f.name==='status').bytes)))
  const focus=makeFocus(agenda,news,taipeiDay(new Date()),taipeiDay(new Date(agenda.at)))
  await writeFile('public/focus.json',JSON.stringify(focus))
  console.log('預覽焦點',focus.rows,focus.count,focus.events.slice(0,5).map(e=>e.label))
  await writeFile('public/calendar.json',JSON.stringify(schedule))
  console.log('預覽排審',schedule.coverage)
  console.log('預覽備份沿用正式站',current.at,current.total,'議案')
}

if (process.env.GITHUB_REF==='refs/heads/beta') {
  await previewBackup()
} else {
  await buildSnapshot()
}

async function buildSnapshot() {
  const data = await collectAgenda()
  console.log(data.at, data.rows.length, '議案')
  await writeFile('public/agenda.json', JSON.stringify(data))
  await writeRSSBackup(data)

  // 靜態備份可在來源故障或本機預覽時使用。
  const {makeBrief} = await import('./brief.mjs')
  const {collectNews} = await import('./news.mjs')
  const [news,calendar] = await Promise.all([collectNews(),verifiedCalendar(fullAgendaRequest())])
  const comparison=await officialReport(data,new Date(),fetch,()=>calendar)
  await writeShareBackup(data,comparison)
  const brief = makeBrief(data,news,calendar)
  console.log('議題', brief.topics.length, '新聞來源', brief.sources.filter(s=>s.ok).length, '預報', brief.meetings.length)
  console.log('個別異動', data.skipped || [], comparison.check.missing, comparison.check.review,
    calendar.meetings.filter(m=>m.pending).map(m=>m.date+' '+m.unit+' '+m.pending))
  await writeFile('public/brief.json',JSON.stringify(brief))
}
