import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

function page() {
  const box={innerHTML:''}
  const context=vm.createContext({
    document:{addEventListener(){},title:''},
    $:()=>box, history:{state:null},
    link:(label,url)=>`<a href="${url}">${label}</a>`,
  })
  vm.runInContext(readFileSync('public/front.js','utf8'),context)
  return {box,context}
}

test('無人機直接網址不依賴即時焦點、新聞或名單服務',async()=>{
  const {box,context}=page()
  context.getBrief=()=>assert.fail('人工查核案例不應等待焦點服務')
  await context.showTopic('drone')
  assert.match(box.innerHTML,/國防部資通電軍指揮部/)
  assert.match(box.innerHTML,/116 年度中央政府總預算案：公務單位預算/)
  assert.match(box.innerHTML,/2026 年 12 月 21 日/)
  assert.match(context.document.title,/無人機/)
})

test('採購金額與上層科目分開，未知審議結果不冒充零元或已通過',()=>{
  const html=page().context.droneTopic()
  for (const text of ['120100 教育訓練業務','120116 訓練綜合作業','2000 業務費','2048 軍事裝備及設施'])
    assert.ok(html.includes(text),text)
  assert.match(html,/原編<b>15,858 千元<\/b>/)
  for (const stage of ['初審','協商','三讀']) assert.ok(html.includes(`${stage}<b>待查</b>`))
  assert.match(html,/1,585\.8 萬元/)
  assert.match(html,/不是全國無人機預算總額/)
  assert.match(html,/可能漏列/)
  assert.match(html,/最新會議日期不能直接套到本項/)
})

test('兩類官方原件保留精確頁次，委員會操作對到現有卡片',()=>{
  const html=page().context.droneTopic()
  const urls=[...html.matchAll(/href="(https:[^"]+)"/g)].map(m=>m[1])
  assert.ok(urls.includes('https://www.mnd.gov.tw/File/59015#page=530'))
  assert.ok(urls.includes('https://www.mnd.gov.tw/File/59015#page=531'))
  assert.ok(urls.includes('https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/06/04/LCEWA01_110604_00255.pdf#page=3'))
  assert.ok(urls.includes('https://ppg.ly.gov.tw/ppg/bills/301110233820200/details'))
  assert.ok(urls.every(url=>['www.mnd.gov.tw','ppg.ly.gov.tw'].includes(new URL(url).hostname)))
  const context=vm.createContext({window:{}})
  vm.runInContext(readFileSync('public/data.js','utf8'),context)
  const slug=html.match(/data-committee="([^"]+)"/)[1]
  assert.equal(context.window.BOARD.committees.find(c=>c.slug===slug)?.name,'外交及國防委員會')
})
