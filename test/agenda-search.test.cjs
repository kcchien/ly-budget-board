const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {runInNewContext} = require('node:vm')

function searchApp(data) {
  const nodes = new Map()
  const $ = id => {
    if (!nodes.has(id)) nodes.set(id, {value:'', addEventListener(){}, focus(){ focused=id },
      children:Array.from({length:4},()=>({setAttribute(){},querySelector:()=>({})}))})
    return nodes.get(id)
  }
  let focused
  const location = {hash:'#agenda'}, replacements = []
  const history = {replaceState(state,title,hash) { replacements.push(hash); location.hash=hash }}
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
    change:term=>changeCareSearch(term),
    hash:()=>location.hash, replacements,
    manual(q) { $('#findIssue').value=q; renderIssues() },
    route:hash=>{location.hash=hash},
    care:()=>({suggestions:!$('#careSearch').hidden, back:!$('#careSearchBack').hidden}),
    filter:id=>$('#'+id).value, focused:()=>focused(),
    results:()=>$('#lanes').innerHTML,
    input:()=>$('#findIssue').value, note:()=>$('#searchNote').textContent, fullNames})
  `, {window:{},document:{addEventListener(){}}, $, data:structuredClone(data),
    esc:String, stamp:()=>'', URLSearchParams, location, history, replacements, focused:()=>focused})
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

test('族名全名的間隔號與空白不影響查到的案號，官方原文不變',()=>{
  const names=['伍麗華Saidhai‧Tahovecahe','伍麗華Saidhai Tahovecahe','伍麗華Saidhai·Tahovecahe']
  const row=(i,extra)=>({...fixture.rows[3],id:String(202110000000100+i),...extra})
  const rows=[row(0,{proposers:[names[0]]}),row(1,{title:'本院委員'+names[1]+'等16人提案'}),row(2,{proposers:['沈伯洋']})]
  const app=searchApp({...fixture,rows})
  for (const q of [...names,'伍麗華'])
    assert.deepEqual([...app.query(q)].sort(),[rows[0].id,rows[1].id],q)
  assert.equal(app.query('伍麗華Saidhai‧不存在').length,0)
  assert.deepEqual(Array.from(app.rows,a=>[a.title,...a.proposers]),rows.map(a=>[a.title,...a.proposers]))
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

const titled=titles=>({...fixture,rows:titles.map((title,i)=>({...fixture.rows[0],id:String(202110000000000+i),title}))})
const found=(app,q)=>Array.from(app.query(q),id=>Number(id.slice(-2))).sort((a,b)=>a-b)

test('只有符合原查詢的搜尋連結換詞及返回會取代網址，重開連結案號一致',async()=>{
  const data=titled(['看護移工','看護及移工','外籍看護','外籍家庭看護工'])
  for (const q of ['看護移工','看護 移工']) for (const term of ['外籍看護','外籍家庭看護工']) {
    const app=searchApp(data)
    await app.deep(q)
    const originalHash=app.hash(), original=app.results()
    app.change(term)
    assert.equal(new URLSearchParams(app.hash().split('?')[1]).get('q'),term)
    const reopened=searchApp(data)
    await reopened.deep(new URLSearchParams(app.hash().split('?')[1]).get('q'))
    assert.equal(reopened.results(),app.results())
    app.change()
    assert.equal(app.hash(),originalHash)
    assert.equal(app.input(),q)
    assert.equal(app.results(),original)
    assert.equal(app.replacements.length,2)
  }
})

test('手動輸入、其他搜尋連結與非搜尋入口不寫入網址，改字後不殘留返回',async()=>{
  for (const hash of ['#agenda','#agenda/planned','#agenda/topic?id=care','#agenda/search?q=長照']) {
    const app=searchApp(titled(['外籍看護']))
    app.route(hash)
    app.manual('看護 移工')
    app.change('外籍看護')
    app.change()
    assert.equal(app.hash(),hash)
    assert.equal(app.replacements.length,0)
  }
  const app=searchApp(titled(['外籍看護']))
  await app.deep('看護移工')
  app.manual('私人輸入')
  assert.equal(app.replacements.length,0)
  app.manual('看護 移工')
  app.change('外籍看護')
  assert.equal(app.replacements.length,0)
  await app.deep('看護 移工')
  app.change('外籍看護')
  const hash=app.hash()
  app.manual('其他詞')
  app.change()
  assert.equal(app.input(),'其他詞')
  assert.equal(app.hash(),hash)
  assert.equal(app.care().back,false)
  await app.deep('看護移工')
  app.change('外籍看護')
  app.route('#agenda')
  app.change()
  assert.equal(app.hash(),'#agenda')
})

test('看護完整查詢只提示，手動換詞與返回保留篩選排序原文及焦點',async()=>{
  const data=titled(['看護移工','看護及移工','外籍看護','外籍家庭看護工'])
  for (const query of ['看護移工','看護 移工']) for (const term of ['外籍看護','外籍家庭看護工']) {
    const app=searchApp(data)
    await app.deep(query)
    assert.equal(app.care().suggestions,true)
    app.query(query,{issueType:'法律案',issueSession:'6',issueStage:'1',issueOrder:'old'})
    const original=app.results()
    assert.equal(app.input(),query)
    app.change(term)
    assert.equal(app.input(),term)
    assert.equal(app.care().suggestions,false)
    assert.equal(app.care().back,true)
    assert.equal(app.focused(),'#careSearchBack')
    assert.ok(app.results().includes(term==='外籍看護'?'202110000000002':'202110000000003'))
    app.change()
    assert.equal(app.input(),query)
    assert.equal(app.results(),original)
    assert.equal(app.filter('issueType'),'法律案')
    assert.equal(app.filter('issueSession'),'6')
    assert.equal(app.filter('issueStage'),'1')
    assert.equal(app.filter('issueOrder'),'old')
    assert.equal(app.focused(),`[data-care-search="${term}"]`)
    assert.deepEqual(Array.from(app.rows,a=>a.title),data.rows.map(a=>a.title))
  }
  const app=searchApp(titled(['外籍看護']))
  assert.equal(app.query('看護移工').length,0)
  assert.equal(app.care().suggestions,true)
  for (const term of ['其他詞','__proto__','<img src=x onerror=alert(1)>']) {
    app.change(term)
    assert.equal(app.input(),'看護移工')
    assert.equal(app.care().back,false)
  }
  app.change('外籍看護')
  assert.match(app.results(),/202110000000000/)
  app.change()
  assert.match(app.results(),/找不到議案/)
  for (const q of ['看護','移工','看護  移工',' 看護移工','看護移工 ','看護 移工 長照','外籍看護','']) {
    app.query(q)
    assert.equal(app.care().suggestions,false,q)
    assert.equal(app.care().back,false,q)
    app.change('外籍看護')
    assert.equal(app.input(),q)
  }
})

test('簡稱連全名一起查，列出查了哪些全名，多個詞仍要同時符合',()=>{
  const app=searchApp(titled(['衛生福利部函送長期照顧十年計畫','衛福部主管基金','衛生福利部中央健康保險署業務費',
    '全民健康保險法第八條','公職人員選舉罷免法第九十條','總統副總統選舉罷免法','國家通訊傳播委員會主管','中央行政機關組織基準法','中央銀行主管','長照服務']))
  assert.deepEqual(found(app,'衛福部'),[0,1,2])
  assert.equal(app.note(),'「衛福部」也查「衛生福利部」')
  assert.deepEqual(found(app,'衛福部 長照'),[0])
  assert.equal(app.note(),'「衛福部」也查「衛生福利部」，「長照」也查「長期照顧」')
  assert.deepEqual(found(app,'長照'),[0,9])
  assert.deepEqual(found(app,'衛福部函送'),[0])
  assert.deepEqual(found(app,'選罷法'),[4,5])
  assert.equal(app.note(),'「選罷法」也查「公職人員選舉罷免法」「總統副總統選舉罷免法」')
  for (const q of ['NCC','ncc']) assert.deepEqual(found(app,q),[6])
  assert.equal(app.note(),'「NCC」也查「國家通訊傳播委員會」')
  // 先比長的簡稱：健保署是機關，不能換成「全民健康保險署」。
  assert.deepEqual(found(app,'健保署'),[2])
  assert.equal(app.note(),'「健保署」也查「中央健康保險署」')
  assert.deepEqual(found(app,'健保法'),[3])
  // 只認詞首，「中央行政」裡的「央行」不是中央銀行。
  assert.deepEqual(found(app,'中央行政'),[7])
  assert.equal(app.note(),'')
  assert.ok(found(app,'央行').includes(8))
  // 查全名不受影響，也不留下前一次的說明。
  assert.deepEqual(found(app,'衛生福利部'),[0,2])
  assert.equal(app.note(),'')
})

test('簡稱表不列查簡稱本來就會找到的全名',()=>{
  const app=searchApp(titled(['測試']))
  const plain=text=>text.toLowerCase().replace(/臺/g,'台')
  for (const [short,names] of Object.entries(app.fullNames)) for (const name of names.split(' '))
    assert.ok(name && !plain(name).includes(plain(short)),short+' 已經是「'+name+'」的一部分')
})

test('首頁搜尋同樣認得簡稱，寫明查了哪個全名，連到看板時保留詞與詞的空格',()=>{
  const learn=readFileSync('public/learn.js','utf8')
  const nodes={'#q':{value:''},'#results':{},'#lookup':{prepend(){}},'#lessons':{prepend(){}}}
  const search=runInNewContext(readFileSync('public/data.js','utf8')+'\n'+readFileSync('public/agenda.js','utf8')+String.raw`
    const B=window.BOARD, MEMBERS={}, caseList=[], lessons=[], topics={school:['校舍耐震補強','','','學校 教育']}, rows=keys=>keys.join()
    const matchesBill=(b,has)=>[b.title,b.summary].some(has)
    let query, brief={topics:[{id:'fraud',label:'防詐與個資',question:'個人資料外洩，誰要負責？',tags:['打詐','個資法'],terms:['詐欺犯罪','個人資料保護'],total:9},
      {id:'juvenile',label:'少年司法',question:'未成年人遇到司法案件，會怎麼處理？',tags:['少年事件處理'],terms:['少年事件處理'],total:9}]}
  `+learn.slice(learn.indexOf('function results() {'),learn.indexOf('const questions = ['))+String.raw`
    q=>{ $('#q').value=q; results(); return $('#results').innerHTML }`,
    {window:{},URLSearchParams,esc:String,$:id=>nodes[id] ||= {addEventListener(){}},
      document:{addEventListener(){},getElementById:()=>({textContent:'',querySelector:()=>({textContent:''})})}})
  assert.match(search('詐騙'),/議題：防詐與個資/)
  assert.match(search('詐騙'),/「詐騙」也查「詐欺」/)
  assert.match(search('衛福部'),/data-committee="welfare-environment"/)
  assert.match(search('衛福部'),/「衛福部」也查「衛生福利部」/)
  assert.match(search('金管會'),/data-committee="finance"/)
  assert.doesNotMatch(search('衛生福利部'),/也查/)
  assert.match(search('少事法'),/議題：少年司法/)
  // 「性平法」的全名含「教育」，不能因此列出校舍題；讀者自己打「教育」時照常列出。
  assert.doesNotMatch(search('性平法'),/school/)
  assert.match(search('教育'),/school/)
  assert.ok(search(' 衛福部 長照 ').includes('#agenda/search?'+new URLSearchParams({q:'衛福部 長照'})))
  assert.doesNotMatch(search(''),/也查|到議案看板搜尋/)
})

// 同快照回歸可由外部指定檔案，避免測試依賴網路或提交整份官方資料。
if (process.env.AGENDA_SNAPSHOT) test('看護換詞在真實快照找到指定案號，返回保持原查詢結果',()=>{
  const app=searchApp(JSON.parse(readFileSync(process.env.AGENDA_SNAPSHOT,'utf8')))
  for (const query of ['看護移工','看護 移工']) {
    app.query(query)
    const original=app.results()
    for (const [term,id] of [['外籍看護','311110089340000'],['外籍家庭看護工','311110207940000']]) {
      app.change(term)
      assert.ok(app.results().includes(id))
      app.change()
      assert.equal(app.results(),original)
    }
  }
})
if (process.env.AGENDA_SNAPSHOT) test('同快照完整案號集合等於原台臺聯集，無關查詢保持一致',()=>{
  const data=JSON.parse(readFileSync(process.env.AGENDA_SNAPSHOT,'utf8'))
  const app=searchApp(data)
  const source=readFileSync('public/agenda.js','utf8').replace("return text.toLowerCase().replace(/臺/g, '台')",'return text.toLowerCase()')
  const original=runInNewContext(readFileSync('public/data.js','utf8')+'\n'+source+'\nprepareIssues(data,window.BOARD).rows',
    {window:{},document:{addEventListener(){}},$:()=>({addEventListener(){}}),data:structuredClone(data)})
  const raw=q=>Array.from(original.filter(a=>q.toLowerCase().trim().split(/\s+/).every(t=>a.search.includes(t))),a=>a.id)
  for (const [a,b,...full] of [['台鐵','臺鐵','台灣鐵路','臺灣鐵路'],['台灣銀行','臺灣銀行'],['台北市','臺北市']]) {
    const union=[...new Set([a,b,...full].flatMap(raw))].sort()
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
