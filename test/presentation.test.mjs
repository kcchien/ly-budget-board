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
    if (kind==='agenda') {
      assert.equal((body.match(/審查完畢不等於三讀通過/g)||[]).length,1)
      assert.equal((body.match(/核對[^。]*原文/g)||[]).length,1)
      assert.ok(body.includes(value.fresh?'議案欄位可能晚於實際進度':'更新未確認'))
    }
    else {
      assert.ok(!body.includes('這是 '+value.date+' 的整理'))
      assert.ok(body.includes('這份整理不會自動更新'))
    }
    if(kind!=='agenda') assert.equal(body.split(value.cardNote).length-1,1)
    assert.match(body,/data-share-summary/)
    assert.ok(body.indexOf('class="actions share-entry"')<body.indexOf('class="share-identity"'))
    assert.ok(body.includes('href="#share-tools">分享</a>'))
  }
})
test('長案名以類別及案號辨識，原文完整保留在原生展開區，80 字以內直接顯示',()=>{
  const base={kind:'agenda',id:'202110273310000',hash:'#agenda/202110273310000',path:'/share/agenda/202110273310000',category:'法律案',billNo:'202110273310000',identity:'法律案（案號 202110273310000）',heading:'法律案',state:'歷史紀錄',date:'2026-12-21',warning:'更新未確認',description:'說明',cardNote:'限制'}
  for (const length of [80,81,1267]) {
    const title='法'.repeat(length-4)+'甲<&乙'
    const page=sharePage({...base,title},'https://example.test')
    const h1=page.match(/<h1>([\s\S]*?)<\/h1>/)[1]
    if(length===80) {
      assert.ok(!page.includes('class="share-full-title"'))
      assert.ok(h1.includes('甲&lt;&amp;乙'))
    } else {
      assert.equal(h1,'<span>法律案</span><span class="share-case-number">案號 202110273310000</span>')
      assert.ok(page.includes('<details class="share-full-title"><summary>完整案名</summary><p>'+title.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</p></details>'))
      assert.ok(!page.includes('<details class="share-full-title" open'))
      assert.ok(page.includes('href="#share-tools">分享</a></div><details class="share-full-title">'))
      assert.ok(page.indexOf('class="share-full-title"')<page.indexOf('data-share-summary'))
      assert.ok(!page.includes('<dl'))
    }
  }
})

test('長標題只留下尚未呈現的會期，個案查核限制及模型不被改寫',()=>{
  const context={window:{}}
  vm.runInNewContext(read('public/data.js'),context)
  const board=context.window.BOARD
  for(const kind of ['agenda','board','committees']) {
    const id=kind==='agenda'?'202110273310000':kind==='board'?board.bills[0].slug:board.committees[0].slug
    const value=shareModel(shareTarget(kind,id),board,{at:'2026-12-21',rows:[{id,title:'法'.repeat(81),type:'法律案',status:'審查完畢'}]})
    value.title='原文'.repeat(60)
    value.cardNote='只核實書面程序，尚未核實個別支出與成效。'
    value.session='第 11 屆第 6 會期'
    const original=structuredClone(value),text=shareLinks(value,'https://example.test').text
    const body=sharePage(value,'https://example.test').split('<body>')[1]
    const fields=body.match(/<dl class="share-identity">([\s\S]*?)<\/dl>/)[1]
    assert.equal(fields,'<div><dt>會期</dt><dd>第 11 屆第 6 會期</dd></div>')
    assert.equal(body.split(value.cardNote).length-1,1)
    assert.deepEqual(value,original)
    assert.equal(shareLinks(value,'https://example.test').text,text)
  }
})
