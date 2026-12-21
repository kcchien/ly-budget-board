import {mkdir,writeFile} from 'node:fs/promises'
import {makeRSSBundle} from './rss.mjs'

export async function writeRSSBackup(agenda,directory='public/rss-backup') {
  if (!Number.isFinite(Date.parse(agenda.at))) throw Error('RSS 備份缺少資料時間')
  const bundle=makeRSSBundle(agenda)
  await mkdir(directory,{recursive:true})
  for (const [key,xml] of Object.entries(bundle)) await writeFile(directory+'/'+key+'.xml',xml)
  // 最後寫索引，缺檔或建置失敗不可被當成可用備份。
  await writeFile(directory+'/index.json',JSON.stringify({format:1,at:agenda.at}))
  console.log('RSS 備份',Object.keys(bundle).length,'類',agenda.at)
}
