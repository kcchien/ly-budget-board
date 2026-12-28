// 抓近 7 天總預算會議的 AI 逐字稿，寫進資料分支的工作目錄，給不能直接連 LYAPI 的雲端查核讀取。
// 執行：node scripts/ivod-transcripts.mjs <輸出目錄>
import {existsSync} from 'node:fs'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readJSON} from './source.mjs'

const api = 'https://v2.ly.govapi.tw/'
const agent = 'LyBudgetBoard/1.0 (https://github.com/kcchien/ly-budget-board; public data audit)'
const notice = 'AI 語音轉寫，可能有錯字、漏字或聽錯人名與數字；不是立法院官方紀錄，正式內容以立法院公報與議事錄為準。'
const kinds = ['委員會','聯席會議','院會']
const taipei = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Taipei',dateStyle:'short',timeStyle:'medium'})
const stamp = d => taipei.format(d).replace(' ','T') + '+08:00'
const sleep = ms => new Promise(resolve => setTimeout(resolve,ms))

// 一次一個請求、間隔至少 1 秒；429 等 30 秒，最多重試 2 次。
export function politeRequest(request=fetch, wait=sleep) {
  let queue = Promise.resolve(), started = false
  return url => {
    const run = queue.then(async () => {
      for (let retry = 0;; retry++) {
        if (started) await wait(retry ? 30000 : 1000)
        started = true
        // 不沿用呼叫端的逾時訊號，否則等待 429 的 30 秒會算進去。
        const response = await request(url,{headers:{'User-Agent':agent},signal:AbortSignal.timeout(60000)})
        if (response.status !== 429 || retry === 2) return response
        await response.body?.cancel()
      }
    })
    queue = run.catch(() => {})
    return run
  }
}

// 只收委員會與院會中，議程列有 116 年度總預算的日期。
export function selectSittings(meets, days) {
  const sittings = new Map()
  for (const meet of meets) {
    if (!kinds.includes(meet.會議種類)) continue
    for (const entry of meet.會議資料 || []) {
      const date = entry.日期, agenda = entry.會議事由 || ''
      if (!days.includes(date)) continue
      const hit = agenda.replace(/\s/g,'').includes('116年度中央政府總預算案')
      // LYAPI 的會議事由最多 1000 字，截斷時寧可多收。
      if (!hit && agenda.length < 1000) continue
      sittings.set(meet.會議代碼+'/'+date, {
        會議日期:date,
        委員會:meet['委員會代號:str']?.join('、') || meet.會議種類,
        會議代碼:meet.會議代碼,
        會議名稱:meet.會議標題 || entry.會議名稱 || '',
        備註:[!hit && '議程超過 LYAPI 字數上限，未能確認是否含總預算',
          meet.資料狀態?.未開會日期?.includes(date) && 'LYAPI 標記這天未開會'].filter(Boolean).join('；') || null
      })
    }
  }
  return [...sittings.values()].sort((a,b) => a.會議日期.localeCompare(b.會議日期) || a.會議代碼.localeCompare(b.會議代碼))
}

const clock = s => [s/3600, s/60%60, s%60].map(n => String(Math.floor(n)).padStart(2,'0')).join(':')

function transcriptText(row, segments) {
  return ['# '+notice,
    '# 會議：'+row.會議日期+' '+row.會議名稱+'（'+row.會議代碼+'）',
    '# 影片：'+row.影片網址,
    '# 逐字稿來源：'+api+'ivods/'+row.影片編號+'（LYAPI）',
    '# 影片開始時間：'+row.影片開始時間+'；下列時間是影片開始後經過的時:分:秒',
    '# 抓取時間：'+row.抓取時間,
    '',
    ...segments.map(s => '['+clock(s.start)+'-'+clock(s.end)+'] '+s.text.replace(/\s+/g,' ').trim()),
    ''].join('\n')
}

async function list(request, name, days, extra, label) {
  const q = new URLSearchParams([...days.map(d => ['日期',d]), ...extra, ['limit','500']])
  const data = await readJSON(request, api+name+'?'+q, label)
  if (!Array.isArray(data[name]) || data.total !== data[name].length) throw new Error(label+'筆數不符')
  return data[name]
}

// 回傳新索引、要寫入的逐字稿，以及這次是否應讓 workflow 失敗。
export async function collect({previous=null, has=()=>false, now=new Date(), request=politeRequest()}) {
  const days = [...Array(7)].map((_,i) => stamp(new Date(now - i*86400000)).slice(0,10)).reverse()
  const attemptedAt = stamp(now)
  const index = {說明:notice, 最後嘗試時間:attemptedAt, 清單更新時間:attemptedAt,
    範圍:{起:days[0],迄:days[6]}, 錯誤:null, 場次:[]}
  const files = new Map()
  const old = previous?.場次 || []
  let meets
  try {
    meets = await list(request,'meets',days,[],'LYAPI 會議清單')
  } catch (error) {
    // 會議清單讀不到時保留上次內容。沒有上次內容就用 null，不能寫成空清單。
    return {files, failed:true, index:{...index, 清單更新時間:previous?.清單更新時間 || null,
      範圍:previous?.範圍 || index.範圍, 錯誤:error.message, 場次:previous?.場次 || null}}
  }
  let videos = null
  try {
    videos = await list(request,'ivods',days,[['影片種類','Full']],'LYAPI 影片清單')
  } catch (error) {
    index.錯誤 = error.message
  }
  let attempted = 0, fetched = 0
  for (const sitting of selectSittings(meets,days)) {
    const same = r => r.會議代碼 === sitting.會議代碼 && r.會議日期 === sitting.會議日期
    const empty = {...sitting, 影片編號:null, 影片網址:null, 影片開始時間:null, 影片結束時間:null, 影片秒數:null,
      有逐字稿:false, 檔案:null, 抓取時間:null, 失敗原因:null}
    if (!videos) {
      const known = old.filter(same)
      index.場次.push(...(known.length ? known : [empty]).map(r => ({...r, 失敗原因:index.錯誤})))
      continue
    }
    const found = videos.filter(v => v.會議資料?.會議代碼 === sitting.會議代碼 && v.日期 === sitting.會議日期)
      .sort((a,b) => a.IVOD_ID - b.IVOD_ID)
    if (!found.length) index.場次.push({...empty, 失敗原因:'LYAPI 尚無完整會議影片'})
    for (const v of found) {
      const id = v.IVOD_ID
      const row = {...empty, 影片編號:id, 影片網址:v.IVOD_URL, 影片開始時間:v.開始時間,
        影片結束時間:v.結束時間, 影片秒數:v.影片長度}
      if (!Number.isSafeInteger(id)) {
        index.場次.push({...row, 影片編號:null, 失敗原因:'LYAPI 影片編號格式錯誤'})
        continue
      }
      const file = 'transcripts/'+sitting.會議日期+'-'+id+'.txt'
      const before = old.find(r => r.影片編號 === id && r.有逐字稿 && r.檔案 === file && has(file))
      // 影片結束時間與長度沒變，就視為上次抓到的已經完整。
      if (before && before.影片結束時間 === v.結束時間 && before.影片秒數 === v.影片長度) {
        index.場次.push({...row, 有逐字稿:true, 檔案:file, 抓取時間:before.抓取時間})
        continue
      }
      // 重抓沒成功時，保留上次的檔案與當時的影片資訊，下一輪會再試。
      const keep = reason => before ? {...before, ...sitting, 失敗原因:reason+'；沿用上次抓到的版本'} : {...row, 失敗原因:reason}
      if (!v.支援功能?.includes('ai-transcript')) {
        index.場次.push(keep('LYAPI 尚未產生 AI 逐字稿'))
        continue
      }
      attempted++
      try {
        const data = await readJSON(request, api+'ivods/'+id+'?output_fields=transcript', 'LYAPI 逐字稿 '+id)
        const segments = data.data?.transcript?.whisperx
        if (!Array.isArray(segments) || !segments.length ||
            !segments.every(s => Number.isFinite(s.start) && Number.isFinite(s.end) && typeof s.text === 'string'))
          throw new Error('LYAPI 逐字稿 '+id+' 內容是空的或格式錯誤')
        const done = {...row, 有逐字稿:true, 檔案:file, 抓取時間:attemptedAt}
        files.set(file, transcriptText(done,segments))
        index.場次.push(done)
        fetched++
      } catch (error) {
        index.場次.push(keep(error.message))
      }
    }
  }
  return {index, files, failed:!videos || (attempted > 0 && !fetched)}
}

async function main(dir) {
  if (!dir) throw new Error('請指定輸出目錄')
  let previous = null
  try {
    previous = JSON.parse(await readFile(join(dir,'index.json'),'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const {index,files,failed} = await collect({previous, has:file => existsSync(join(dir,file))})
  await mkdir(join(dir,'transcripts'),{recursive:true})
  for (const [file,text] of files) await writeFile(join(dir,file),text)
  await writeFile(join(dir,'index.json'),JSON.stringify(index,null,2)+'\n')
  if (index.錯誤) console.log('清單讀取失敗：'+index.錯誤)
  for (const r of index.場次 || [])
    console.log([r.會議日期,r.委員會,r.影片編號 ?? '無影片',
      r.有逐字稿 ? (files.has(r.檔案) ? '本次抓到 '+Buffer.byteLength(files.get(r.檔案))+' bytes，'+(files.get(r.檔案).match(/^\[/gm)?.length || 0)+' 段' : '已有') : '沒有逐字稿',
      r.失敗原因].filter(Boolean).join('　'))
  if (failed) process.exitCode = 1
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main(process.argv[2])
