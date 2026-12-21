import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {shareModel,shareTarget,sharePage} from '../scripts/share.mjs'

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8')
test('共用外連宣告另開分頁，來源名稱與原文符號保留且安全轉義',()=>{
  const source=read('public/app.js')
  const context=vm.createContext({})
  vm.runInContext(source.slice(source.indexOf('function esc('),source.indexOf("$('#fontBtn')"))+source.slice(source.indexOf('function link('),source.indexOf('function chartSource(')),context)
  const html=context.link('來源・正式名稱 → <文件>','https://example.test/?a=1&b=2')
  assert.match(html,/來源・正式名稱 → &lt;文件&gt;/)
  assert.match(html,/aria-label=".*（另開分頁）"/)
  assert.match(html,/<svg[^>]*aria-hidden=true/)
  assert.match(html,/a=1&amp;b=2/)
})
test('議程的日期時間、委員會與地點分行，不改會議原標題',()=>{
  const context=vm.createContext({document:{addEventListener(){}},esc:value=>String(value),namedSource:(title,url)=>`<a href="${url}">${title}</a>`})
  vm.runInContext(read('public/front.js'),context)
  const html=context.meeting({date:'2026-12-21',time:'09:00-12:00',unit:'教育及文化委員會',room:'群賢樓101',title:'原標題・甲 → 乙',url:'https://example.test'})
  assert.match(html,/<time[^>]*>12\/21 週一 09:00-12:00<\/time><span>教育及文化委員會<\/span><span>地點：群賢樓101<\/span>/)
  assert.ok(html.includes('原標題・甲 → 乙'))
})
test('三種分享入口依實際站內去向命名，警語與限制各出現一次',()=>{
  const context={window:{}}
  vm.runInNewContext(read('public/data.js'),context)
  const board=context.window.BOARD
  const catalog={...board,bills:board.bills,committees:board.committees}
  for (const [kind,id,label] of [['agenda','202110273310000','議案詳情'],['board',board.bills[0].slug,'預算詳情'],['committees',board.committees[0].slug,'委員會詳情']]) {
    const value=shareModel(shareTarget(kind,id),catalog,{at:'2026-12-21',rows:[{id,title:'短案名',status:'審查完畢',type:'法律案'}]})
    const page=sharePage(value,'https://example.test')
    assert.ok(page.includes(`href="/#${kind}/${id}">${label}</a>`))
    assert.ok(!page.includes('開啟這張卡片與原文'))
    const body=page.slice(page.indexOf('<body>'))
    assert.equal(body.split(value.warning).length-1,1)
    assert.equal(body.split(value.cardNote).length-1,1)
    assert.match(body,/data-share-summary/)
  }
})
