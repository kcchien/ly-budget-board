const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const vm=require('node:vm')
const redundant=/^(分享|關注|推薦)這(張|個|件)/u
test('操作名稱不加指示詞，檢查控制項而不改問題句或資料',()=>{
  for(const file of ['app','agenda','front']) {
    const source=readFileSync('public/'+file+'.js','utf8')
    const labels=[...source.matchAll(/<button\b[^>]*>([^<]*)<\/button>/g)].map(match=>match[1].trim())
    assert.ok(labels.length>0)
    for(const label of labels)assert.equal(redundant.test(label),false,file+'：'+label)
  }
})
test('動態關注及取消名稱精簡，可及名稱仍指明同一個目標',()=>{
  const source=readFileSync('public/app.js','utf8')
  const code=source.slice(source.indexOf('function renderSubs()'),source.indexOf('async function loadSubs()'))
  const items=['116 年度中央政府總預算案','財政委員會','議案 202110267870000 國民體育法修正草案']
  const buttons=items.map((watch,i)=>({dataset:{watch},classList:{contains:()=>i===1},attrs:{},setAttribute(k,v){this.attrs[k]=v}}))
  const target={}
  const context=vm.createContext({$:s=>s==='#myWatch'?target:null,$$:()=>buttons,mySubs:[],pending:false,
    topics:{},reminders:{},B:{bills:[],committees:[]},bookmark:'<svg aria-hidden="true"></svg>',esc:String,issueLink:(_id,title)=>title})
  vm.runInContext(code+'\nrenderSubs()',context)
  for(const button of buttons) {
    assert.equal(button.attrs['aria-label'],'關注'+button.dataset.watch)
    assert.equal(button.attrs['aria-pressed'],false)
    assert.equal(redundant.test(button.textContent||''),false)
  }
  context.mySubs=items
  vm.runInContext('renderSubs()',context)
  for(const button of buttons) {
    assert.equal(button.attrs['aria-label'],'取消關注'+button.dataset.watch)
    assert.equal(button.attrs['aria-pressed'],true)
    assert.equal(redundant.test(button.textContent||''),false)
  }
})
test('推薦失敗重試與已推薦狀態不恢復冗詞，請求仍指向同一事件',async()=>{
  const source=readFileSync('public/front.js','utf8')
  const code=source.slice(source.indexOf('function voting('),source.indexOf('function droneTopic('))
  const button={textContent:'推薦事件'},note={},saved=new Map(),requests=[]
  const context=vm.createContext({$:s=>s==='#recommend'?button:note,
    storage:{get:key=>saved.get(key),set:(key,value)=>saved.set(key,value)},
    fetch:async(url,options)=>{requests.push({url,options});return {ok:requests.length>1,json:async()=>({ok:true})}}})
  vm.runInContext(code+'\nvoting({id:"event-212110273310000"})',context)
  await button.onclick()
  assert.equal(button.disabled,false)
  assert.equal(button.textContent,'推薦事件')
  await button.onclick()
  assert.equal(button.disabled,true)
  assert.equal(button.textContent,'今天已推薦')
  vm.runInContext('voting({id:"event-212110273310000"})',context)
  assert.equal(requests.length,2)
  for(const request of requests) {
    assert.equal(request.url,'/api/interest?topic=event-212110273310000')
    assert.equal(request.options.method,'POST')
    assert.equal(request.options.headers['X-Topic-Vote'],'1')
  }
  assert.equal(redundant.test(button.textContent),false)
})
