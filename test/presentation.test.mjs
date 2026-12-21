import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {shareModel,shareTarget,sharePage,shareLinks} from '../scripts/share.mjs'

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
test('分享頁以結構欄位排版，保留公文名稱與純文字識別，不解析識別字串',()=>{
  const title='公文原名・甲｜乙（正式名稱）'
  const value=shareModel(shareTarget('agenda','202110273310000'),{},
    {at:'2026-12-21',rows:[{id:'202110273310000',title,type:'法律案',status:'審查完畢'}]})
  const identity=value.identity
  const text=shareLinks(value,'https://example.test').text
  assert.ok(text.includes(identity))
  assert.ok(text.includes(title))
  value.identity='只供圖卡及複製使用・不應出現在畫面'
  const page=sharePage(value,'https://example.test')
  assert.ok(page.includes('<h1>'+title+'</h1>'))
  assert.ok(page.includes('<dt>類別</dt><dd>法律案</dd>'))
  assert.ok(page.includes('<dt>案號</dt><dd>202110273310000</dd>'))
  assert.ok(!page.includes(value.identity))
  assert.equal(value.category,'法律案')
  assert.equal(value.billNo,'202110273310000')
  assert.equal(shareLinks({...value,identity},'https://example.test').text,text)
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
    assert.ok(body.includes('<header class="share-header"><p class="kicker">國會進行式</p><p>公開分享</p><h1>'))
    assert.ok(body.includes('<dl class="share-identity"><div><dt>類別</dt><dd>'+value.category+'</dd></div>'))
    assert.ok(!body.includes(value.identity))
    if (value.billNo) assert.ok(body.includes('<div><dt>案號</dt><dd>'+value.billNo+'</dd></div>'))
    else assert.ok(body.includes('<div><dt>會期</dt><dd>第 11 屆第 6 會期</dd></div>'))
    assert.equal(body.split(value.warning).length-1,1)
    assert.equal(body.split(value.cardNote).length-1,1)
    assert.match(body,/data-share-summary/)
  }
})
