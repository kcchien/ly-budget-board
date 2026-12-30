const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const vm = require('node:vm')

const app = readFileSync('public/app.js','utf8')
const code = app.slice(app.indexOf('/* subscriptions via'),app.indexOf('async function loadStatus()'))
const finance = '財政委員會', interior = '內政委員會'

// 同一個瀏覽器的分頁共用儲存區，寫入時只通知其他分頁。notify 設為 false 代表通知還沒送到。
function browser({saved,canRead=true,canWrite=true,notify=true}={}) {
  const data = new Map(saved ? [['lybb-subs',JSON.stringify(saved)]] : [])
  const state = {canRead,canWrite,notify,sent:[],respond:async()=>({ok:true,items:[]})}
  const tabs = []
  state.saved = () => JSON.parse(data.get('lybb-subs') ?? 'null')
  state.open = () => {
    const nodes = {'#notice':{textContent:''},'#drawerNotice':{textContent:''},'#myWatch':{}}
    const button = {dataset:{watch:finance},classList:{contains:()=>false},setAttribute(){}}
    const listeners = []
    const context = vm.createContext({
      $:id=>nodes[id] ?? null, $$:()=>[button], topics:{}, reminders:{}, B:{bills:[],committees:[]},
      esc:String, bookmark:'', location:{protocol:'https:'}, AbortSignal:{timeout(){}},
      setTimeout:(...args)=>setTimeout(...args), clearTimeout:id=>clearTimeout(id),
      addEventListener:(type,run)=>{ if (type==='storage') listeners.push(run) },
      localStorage:{
        getItem(key) { if (!state.canRead) throw Error('不能讀'); return data.get(key) ?? null },
        setItem(key,value) {
          if (!state.canWrite) throw Error('不能寫')
          data.set(key,value)
          if (state.notify) for (const other of tabs) if (other!==listeners) for (const run of other) run({key})
        },
        removeItem(){},
      },
      fetch:async(url,{method,body})=>{
        if (method==='POST') state.sent.push(JSON.parse(body).items)
        const result = await state.respond(method)
        return {ok:result.ok,json:async()=>result}
      },
    })
    tabs.push(listeners)
    vm.runInContext(code,context)
    const tab = {
      load:()=>vm.runInContext('loadSubs()',context),
      toggle:(item,inDialog=false)=>context.toggleWatch(item,{closest:()=>inDialog}),
      items:()=>Array.from(vm.runInContext('mySubs',context)),
      label:()=>button.textContent, notice:()=>nodes['#notice'].textContent, dialogNotice:()=>nodes['#drawerNotice'].textContent,
    }
    tab.load()
    return tab
  }
  return state
}

test('兩個分頁各改一項，後按的不會蓋掉先按的，已取消的也不會再出現', async () => {
  for (const notify of [true,false]) {
    const both = browser({notify}), a = both.open(), b = both.open()
    await a.toggle(finance)
    await b.toggle(interior)
    assert.deepEqual(both.saved(),[finance,interior])
    assert.deepEqual(both.sent.at(-1),[finance,interior])

    const cancelled = browser({notify,saved:[finance]}), c = cancelled.open(), d = cancelled.open()
    await c.toggle(finance)
    await d.toggle(interior)
    assert.deepEqual(cancelled.saved(),[interior])
    assert.deepEqual(cancelled.sent.at(-1),[interior])
  }
})

test('畫面還沒更新時，照讀者看到的按鈕決定加入或取消', async () => {
  const add = browser({notify:false}), a = add.open(), b = add.open()
  await a.toggle(finance)
  assert.equal(b.label(),'關注')
  await b.toggle(finance)
  assert.deepEqual(add.saved(),[finance])

  const remove = browser({notify:false,saved:[finance]}), c = remove.open(), d = remove.open()
  await c.toggle(finance)
  assert.equal(d.label(),'取消關注')
  await d.toggle(finance)
  assert.deepEqual(remove.saved(),[])
})

test('一個分頁改了關注，另一個分頁的清單和按鈕跟著更新', async () => {
  const state = browser(), a = state.open(), b = state.open()
  await a.toggle(finance)
  assert.deepEqual(b.items(),[finance])
  assert.equal(b.label(),'取消關注')
  await a.toggle(finance)
  assert.deepEqual(b.items(),[])
  assert.equal(b.label(),'關注')
  assert.equal(b.notice(),'')
})

test('還在讀取雲端副本時別的分頁改了清單，晚到的副本不能蓋掉它', async () => {
  const state = browser(), a = state.open()
  await a.load()
  let answer
  state.respond = method => method==='POST' ? {ok:true} : new Promise(resolve=>{ answer=resolve })
  const b = state.open()
  await a.toggle(finance)
  answer({ok:true,items:[interior]})
  await new Promise(setImmediate)
  assert.deepEqual(state.saved(),[finance])
  assert.deepEqual(b.items(),[finance])
})

test('100 項上限以最新清單計算，滿了仍可取消', async () => {
  const items = Array.from({length:99},(_,i)=>'議題 '+i)
  const state = browser({notify:false,saved:items}), a = state.open(), b = state.open()
  await a.toggle(finance)
  await b.toggle(interior)
  assert.equal(b.notice(),'最多可關注 100 項，請先取消一項。')
  assert.deepEqual(state.saved(),[...items,finance])
  await b.toggle(items[0])
  await b.toggle(interior)
  assert.deepEqual(state.saved(),[...items.slice(1),finance,interior])
})

test('瀏覽器不能存資料或同步失敗時，照舊保留手上的清單並說明', async () => {
  for (const blocked of [{canRead:false,canWrite:false},{canWrite:false},{canWrite:false,saved:['夜班津貼']}]) {
    const state = browser(blocked), tab = state.open(), before = blocked.saved ?? []
    state.respond = async () => ({ok:false})
    await tab.toggle(finance)
    assert.equal(tab.notice(),'清單只在本次瀏覽期間保留。')
    await tab.toggle(interior)
    assert.deepEqual(tab.items(),[...before,finance,interior])
  }
  const state = browser(), tab = state.open()
  state.respond = async () => { throw Error('斷線') }
  await tab.toggle(finance)
  assert.equal(tab.notice(),'關注清單已存在本機。')
  assert.deepEqual(state.saved(),[finance])
})

test('每則提示都停留 3 秒，不被前一則的計時提早清掉', async t => {
  t.mock.timers.enable({apis:['setTimeout']})
  const state = browser({saved:Array.from({length:99},(_,i)=>'議題 '+i)}), tab = state.open()
  await tab.toggle(finance)
  assert.equal(tab.notice(),'已更新關注清單。')
  t.mock.timers.tick(2200)
  await tab.toggle(finance)
  t.mock.timers.tick(2999)
  assert.equal(tab.notice(),'已更新關注清單。')
  t.mock.timers.tick(1)
  assert.equal(tab.notice(),'')

  // 頁面和彈出視窗的提示各自計時。
  await tab.toggle(finance)
  t.mock.timers.tick(1000)
  await tab.toggle('食安',true)
  assert.equal(tab.dialogNotice(),'最多可關注 100 項，請先取消一項。')
  await tab.toggle(finance,true)
  t.mock.timers.tick(2000)
  assert.equal(tab.notice(),'')
  assert.equal(tab.dialogNotice(),'已更新關注清單。')
  t.mock.timers.tick(1000)
  assert.equal(tab.dialogNotice(),'')

  // 已達上限的說明會留著，前一則的計時也不能把它清掉。
  await tab.toggle(finance)
  await tab.toggle('食安')
  t.mock.timers.tick(5000)
  assert.equal(tab.notice(),'最多可關注 100 項，請先取消一項。')
})
