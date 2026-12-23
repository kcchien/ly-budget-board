const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {runInNewContext} = require('node:vm')

function searchApp(data) {
  const nodes = new Map()
  const $ = id => {
    if (!nodes.has(id)) nodes.set(id, {value:'', addEventListener(){},
      children:Array.from({length:4},()=>({setAttribute(){},querySelector:()=>({})}))})
    return nodes.get(id)
  }
  return runInNewContext(readFileSync('public/data.js','utf8')+'\n'+readFileSync('public/agenda.js','utf8')+String.raw`
    const B = window.BOARD
    agenda = prepareIssues(data, B)
    issueCard = a => a.id + ','
    issueLimit = Infinity
    const rosterReady = Promise.resolve(), statusReady = Promise.resolve()
    agendaLoading = Promise.resolve()
    ;({rows:agenda.rows, query(q, filters={}) {
      resetIssues(); issueLimit = Infinity
      $('#findIssue').value = q
      for (const [id,value] of Object.entries(filters)) $('#'+id).value = value
      renderIssues()
      return Array.from($('#lanes').innerHTML.matchAll(/(\d{15}),/g),m=>m[1])
    }, async deep(q) {
      const part = 'search?q='+encodeURIComponent(q)
      location.hash = '#agenda/'+part
      await showAgenda(part)
      return $('#findIssue').value
    }, topic(terms) { issueTopic={id:'test',label:'test',terms}; renderIssues(); return $('#issueCount').textContent },
    input:()=>$('#findIssue').value})
  `, {window:{},document:{addEventListener(){}}, $, data:structuredClone(data),
    esc:String, stamp:()=>'', URLSearchParams, location:{hash:'#agenda'}})
}

const fixture = {at:'2026-12-23T00:00:00Z',rows:[
  '台鐵台灣銀行台北市 ABC', '臺鐵臺灣銀行臺北市 abc', '台鐵臺鐵', '無關測試',
].map((title,i)=>({id:String(202110000000000+i),title,type:'法律案',org:'',units:[],proposers:[],
  status:'交付審查',session:6,date:'2026-12-'+(20+i),start:'2026-12-'+(10+i)}))}

test('議案搜尋台臺雙向、多詞、同筆兩寫與空白復原，保留輸入及官方原文', async()=>{
  const app=searchApp(fixture)
  for (const [a,b,count] of [['台鐵','臺鐵',3],['台灣銀行','臺灣銀行',2],['台北市','臺北市',2]]) {
    const ids=app.query(a)
    assert.equal(ids.length,count)
    assert.deepEqual(app.query(b),ids)
    assert.equal(new Set(ids).size,count)
    assert.equal(app.input(),b)
    assert.equal(await app.deep(b),b)
    assert.equal(app.topic([b]),a==='台鐵' ? '符合 2 個案號' : '符合 1 個案號')
  }
  assert.equal(app.query(' 臺鐵  台北市 ABC ').length,2)
  assert.equal(app.query('無關測試').length,1)
  assert.equal(app.query('不存在').length,0)
  assert.equal(app.query('').length,4)
  assert.equal(app.query(' \t ').length,4)
  assert.equal(app.query('台鐵',{issueType:'一般提案'}).length,0)
  assert.equal(app.query('台鐵',{issueSession:'5'}).length,0)
  assert.equal(app.query('台鐵',{issueStage:'2'}).length,0)
  for (const issueOrder of ['recent','old','new'])
    assert.deepEqual(app.query('台鐵',{issueOrder}),app.query('臺鐵',{issueOrder}))
  assert.deepEqual(Array.from(app.rows,a=>a.title),fixture.rows.map(a=>a.title))
})

test('來文機關、提案人、委員會與會議欄位同樣比對異寫，不擴大成其他字形轉換',()=>{
  for (const field of ['org','proposers','units','latest','room']) {
    const row={...fixture.rows[0],title:'一般測試',[field]:['proposers','units'].includes(field)?['臺灣']: '臺灣'}
    const app=searchApp({...fixture,rows:[row]})
    assert.equal(app.query('台灣').length,1)
    assert.equal(app.query('臺灣').length,1)
    assert.equal(app.query('台湾').length,0)
    assert.deepEqual(JSON.parse(JSON.stringify(app.rows[0][field])),row[field])
  }
})

// 同快照回歸可由外部指定檔案，避免測試依賴網路或提交整份官方資料。
if (process.env.AGENDA_SNAPSHOT) test('同快照完整案號集合等於原台臺聯集，無關查詢保持一致',()=>{
  const data=JSON.parse(readFileSync(process.env.AGENDA_SNAPSHOT,'utf8'))
  const app=searchApp(data)
  const source=readFileSync('public/agenda.js','utf8').replace("return text.toLowerCase().replace(/臺/g, '台')",'return text.toLowerCase()')
  const original=runInNewContext(readFileSync('public/data.js','utf8')+'\n'+source+'\nprepareIssues(data,window.BOARD).rows',
    {window:{},document:{addEventListener(){}},$:()=>({addEventListener(){}}),data:structuredClone(data)})
  const raw=q=>Array.from(original.filter(a=>q.toLowerCase().trim().split(/\s+/).every(t=>a.search.includes(t))),a=>a.id)
  for (const [a,b] of [['台鐵','臺鐵'],['台灣銀行','臺灣銀行'],['台北市','臺北市']]) {
    const union=[...new Set([...raw(a),...raw(b)])].sort()
    assert.ok(union.length)
    for (const q of [a,b]) {
      const ids=app.query(q)
      assert.equal(ids.length,new Set(ids).size)
      assert.deepEqual([...ids].sort(),union)
    }
    console.log(JSON.stringify({query:a,alternate:b,original:[raw(a).length,raw(b).length],union}))
  }
  for (const q of ['教育','銀行','xyz不存在','']) assert.deepEqual([...app.query(q)].sort(),raw(q).sort())
})
