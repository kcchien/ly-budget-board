import test from 'node:test'
import assert from 'node:assert/strict'
import {collectAgenda} from '../scripts/agenda.mjs'

const bill = (n, more={}) => ({議案編號:String(202110232650000+n),屆:11,議案名稱:'測試',議案類別:'法律案',
  '提案單位/提案委員':'測試',議案狀態:'三讀',...more})
function fixture({known=[bill(0)], missing=[bill(1,{議案類別:null})], mutate=()=>{}}={}) {
  const calls=[]
  const all=[...known,...missing]
  const request=async url=>{
    const q=new URL(url).searchParams
    const stage=url.includes('/meets?')?'meets':q.get('agg')==='議案狀態'?'statuses':q.has('agg')?'categories':q.has('議案類別')?'known':'cross'
    calls.push({stage,limit:Number(q.get('limit'))})
    const groups=field=>[...new Set(all.map(b=>b[field]))].map(value=>({[field]:value,count:all.filter(b=>b[field]===value).length}))
    let data=stage==='meets'?{total:1,meets:[{}]}:stage==='categories'?{total:all.length,aggs:[{buckets:[{議案類別:'法律案',count:known.length}]}]}:
      stage==='statuses'?{total:all.length,aggs:[{buckets:groups('議案狀態')}]}:
      {total:stage==='known'?known.length:all.filter(b=>b.議案狀態===q.get('議案狀態')).length,
        bills:stage==='known'?structuredClone(known):structuredClone(all.filter(b=>b.議案狀態===q.get('議案狀態')))}
    const response=mutate(stage,data,q)
    return response || Response.json(data)
  }
  return {calls,run:()=>collectAgenda(request)}
}

test('正常數量不額外查詢；缺類別以唯一案號完整對帳並保留證據',async()=>{
  const normal=fixture({missing:[]})
  assert.equal((await normal.run()).reconciliation,undefined)
  assert.deepEqual(normal.calls.map(c=>c.stage),['categories','meets','known'])
  const f=fixture({known:[bill(0),bill(2,{議案狀態:'交付審查'})]})
  const data=await f.run()
  assert.equal(data.rows.length,2)
  assert.deepEqual(data.skipped,[bill(1).議案編號])
  assert.deepEqual(data.reconciliation,{total:3,categorized:2,statuses:[
    {status:'三讀',total:2,categorized:1,missing:[bill(1).議案編號]},
    {status:'交付審查',total:1,categorized:1,missing:[]}]})
  assert.deepEqual(f.calls.slice(-2),[{stage:'statuses',limit:1},{stage:'cross',limit:2}])
})

test('缺類別與原有隔離合計沿用 10 筆上限；超限不啟動交叉查詢',async()=>{
  const known=[bill(0),...Array.from({length:9},(_,i)=>bill(i+2,{議案名稱:null}))]
  assert.equal((await fixture({known}).run()).skipped.length,10)
  const f=fixture({known:[...known,bill(12,{議案名稱:null})]})
  await assert.rejects(f.run(),/安全上限/)
  assert.equal(f.calls.some(c=>c.stage==='statuses'),false)
})

test('多個差額狀態分別查詢，沒有類別的案號不能重複或漏算',async()=>{
  const data=await fixture({missing:[bill(1,{議案類別:null}),bill(2,{議案類別:null,議案狀態:'審查完畢'})]}).run()
  assert.deepEqual(data.skipped,[bill(1).議案編號,bill(2).議案編號])
})

for (const [name,mutate] of [
  ['總數變動',(s,d)=>{if(s==='statuses')d.total++}],
  ['狀態聚合缺列',(s,d)=>{if(s==='statuses')d.aggs[0].buckets=[]}],
  ['狀態聚合合計不符',(s,d)=>{if(s==='statuses')d.aggs[0].buckets[0].count++}],
  ['重複狀態',(s,d)=>{if(s==='statuses')d.aggs[0].buckets.push(d.aggs[0].buckets[0])}],
  ['空白狀態',(s,d)=>{if(s==='statuses')d.aggs[0].buckets[0].議案狀態=''}],
  ['錯誤數字型別',(s,d)=>{if(s==='statuses')d.aggs[0].buckets[0].count='2'}],
  ['狀態總數短少',(s,d)=>{if(s==='cross')d.total--}],
  ['狀態明細截斷',(s,d)=>{if(s==='cross')d.bills.pop()}],
  ['重複案號',(s,d)=>{if(s==='cross')d.bills[1].議案編號=d.bills[0].議案編號}],
  ['不合法案號',(s,d)=>{if(s==='cross')d.bills[1].議案編號='PRIVATE'}],
  ['錯屆',(s,d)=>{if(s==='cross')d.bills[1].屆=10}],
  ['錯狀態',(s,d)=>{if(s==='cross')d.bills[1].議案狀態='其他'}],
  ['新案其實有類別',(s,d)=>{if(s==='cross')d.bills[1].議案類別='法律案'}],
  ['未明確回傳 null',(s,d)=>{if(s==='cross')delete d.bills[1].議案類別}],
  ['空白類別不是 null',(s,d)=>{if(s==='cross')d.bills[1].議案類別=''}],
  ['已收案號變更類別',(s,d)=>{if(s==='cross')d.bills[0].議案類別=null}],
  ['用另一缺類別案取代已收案號',(s,d)=>{if(s==='cross')d.bills[0]=bill(9,{議案類別:null})}],
  ['分類批次短少',(s,d)=>{if(s==='known')d.total++}],
]) test('拒收：'+name,async()=>{
  await assert.rejects(fixture({mutate}).run(),/對帳|筆數/)
})

test('狀態減少或消失，不能用另一狀態增加來抵銷',async()=>{
  for(const remove of [true,false]) await assert.rejects(fixture({known:[bill(0),bill(2,{議案狀態:'交付審查'})],
    mutate:(s,d)=>{if(s==='statuses'){
      d.aggs[0].buckets[0].count++
      if(remove)d.aggs[0].buckets.pop()
      else d.aggs[0].buckets[1].count--
    }}}).run(),/對帳/)
})

test('原分類有重複案號時不能以另一缺類別案補齊',async()=>{
  await assert.rejects(fixture({known:[bill(0),bill(0)]}).run(),/對帳/)
})

test('額外交叉核對最多讀 10000 列，超過就拒收而不發明細請求',async()=>{
  const known=Array.from({length:10000},(_,i)=>bill(i))
  const f=fixture({known,missing:[bill(10000,{議案類別:null})]})
  await assert.rejects(f.run(),/安全上限/)
  assert.equal(f.calls.some(c=>c.stage==='cross'),false)
  assert.equal((await fixture({known:known.slice(1),missing:[bill(10000,{議案類別:null})]}).run()).rows.length,9999)
})

test('獨立聚合或交叉明細來源失敗時拒收，不回傳部分資料',async()=>{
  for(const stage of ['statuses','cross']) await assert.rejects(fixture({mutate:s=>s===stage?new Response(null,{status:429}):undefined}).run(),/無法讀取/)
})
