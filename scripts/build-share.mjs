import {readFile,writeFile} from 'node:fs/promises'
import vm from 'node:vm'
import {gunzipSync} from 'node:zlib'

// 只讀本倉庫的教學資料，不把訪客輸入當成程式執行。
const context={window:{}}
vm.runInNewContext(await readFile(new URL('../public/data.js',import.meta.url),'utf8'),context)
const board=context.window.BOARD
const catalog={asOf:board.asOf,reviewedAt:board.reviewedAt,committeeReviewedAt:board.committeeReviewedAt,
  bills:board.bills.map(({slug,title,type,billNo,stage,deadline,dates})=>({slug,title,type,billNo,stage,deadline,dates})),
  committees:board.committees.map(({slug,name,money,progress,unlisted})=>({slug,name,money,progress,unlisted}))}
await writeFile(new URL('../public/share-catalog.json',import.meta.url),JSON.stringify(catalog))
console.log('分享目錄',catalog.bills.length,'張預算卡',catalog.committees.length,'個委員會')

// 請求端直接使用點陣，避免每個新執行個體解壓整份字形。
await writeFile(new URL('../public/share-glyphs.bin',import.meta.url),gunzipSync(await readFile(new URL('../public/share-glyphs.bin.gz',import.meta.url))))
