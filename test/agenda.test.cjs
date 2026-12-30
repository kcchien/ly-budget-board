const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {runInNewContext} = require('node:vm')
const events = {addEventListener(){}}
const api = runInNewContext(['data','flow','agenda'].map(f => readFileSync('public/'+f+'.js','utf8')).join('\n') +
  '\n;({prepareIssues, reviewContacts, budgetTiming, workRole, flowTimeline, board:window.BOARD})',
  {window:{}, document:events, $:()=>events, esc:String})

test('重新抓取全屆，同號不重算，保留沒會期的法律案與多委員會紀錄', async () => {
  const {collectAgenda} = await import('../scripts/agenda.mjs')
  const row = {議案編號:'202110232650000', 屆:11, 議案名稱:'測試', 議案類別:'法律案',
    '提案單位/提案委員':'測試',議案狀態:'交付審查',議案流程:[{狀態:'排入院會 (交司法及法制、教育及文化兩委員會)'}]}
  const collect = (items, n) => collectAgenda(async url => Response.json(url.includes('meets?') ? {total:1,meets:[{}]} : url.includes('agg=')
    ? {total:n,aggs:[{buckets:[{議案類別:'法律案',count:n}]}]}
    : {bills:items,total:items.length}))
  const {rows} = await collect([row],1)
  assert.equal(rows[0].session,null)
  assert.deepEqual(rows[0].units,['司法及法制、教育及文化兩委員會'])
  await assert.rejects(collect([row],2), /筆數/)
})

test('個別議案重複或欄位不完整時略過並列出案號，超過 10 筆才拒收', async () => {
  const {collectAgenda} = await import('../scripts/agenda.mjs')
  const row = n => ({議案編號:String(202110232650000+n), 屆:11, 議案名稱:'測試', 議案類別:'法律案','提案單位/提案委員':'測試',議案狀態:'交付審查'})
  const collect = items => collectAgenda(async url => Response.json(url.includes('meets?') ? {total:1,meets:[{}]} : url.includes('agg=')
    ? {total:items.length,aggs:[{buckets:[{議案類別:'法律案',count:items.length}]}]} : {bills:items,total:items.length}))
  assert.equal('skipped' in await collect([row(0)]), false)
  const d = await collect([row(0),row(0),{...row(1),最新進度日期:'錯誤'},{...row(2),議案名稱:null},{...row(3),議案編號:'PRIVATE'}])
  assert.deepEqual(d.rows.map(a=>a.id),['202110232650000'])
  assert.deepEqual(d.skipped,['202110232650000','202110232650001','202110232650002','案號格式不符'])
  const bad = Array.from({length:11},(_,i)=>({...row(i+1),議案狀態:''}))
  assert.equal((await collect([row(0),...bad.slice(1)])).skipped.length,10)
  await assert.rejects(collect([row(0),...bad]), /11 筆議案欄位不完整.*202110232650001/)
})

test('已有結果的議案不採用來源抓取以後或晚於咨請公布的開會日，排程日期照來源記載', async () => {
  const {collectAgenda} = await import('../scripts/agenda.mjs')
  const sitting = (狀態,...日期) => ({狀態,日期,會議代碼:'院會-11-6-11','院會/委員會':'院會'})
  const office = (狀態,day) => ({狀態,日期:[day],'院會/委員會':'議事處'})
  const cases = [
    ['咨請公布之後的開會日不採用', '2025-08-19', '2025-08-15', [sitting('三讀','2025-08-15','2025-08-19'),office('咨請公布','2025-08-18')]],
    ['同一天總統公布，單位仍是院會', '2025-08-19', '2025-08-15', [sitting('三讀','2025-08-15','2025-08-19'),office('咨請公布','2025-08-18'),office('總統公布','2025-08-19')]],
    ['還沒到的開會日不採用', '2099-08-22', '2025-08-19', [sitting('三讀','2025-08-15','2025-08-19','2099-08-22')]],
    ['三讀後又排入下一次院會，不採用後面那次', '2025-08-26', '2025-08-19', [sitting('三讀','2025-08-15','2025-08-19'),sitting('排入院會(討論事項)','2025-08-22','2025-08-26'),office('咨請公布','2025-08-28')]],
    ['更早一次的咨請公布不算', '2025-08-19', '2025-08-19', [office('咨請公布','2025-06-01'),sitting('三讀','2025-08-15','2025-08-19')]],
    ['三讀那一步沒有日期就照來源', '2025-08-19', '2025-08-19', [sitting('排入院會(討論事項)','2025-08-15','2025-08-19'),sitting('三讀')]],
    ['清晨就抓到的結果，不會是當天開會才決定', '2025-08-22', '2025-08-15', [sitting('逕付二讀(交付協商)','2025-08-15','2025-08-19','2025-08-22')], '2025-08-19T03:15:48+08:00'],
    ['當天晚上才抓到，當天仍有可能', '2025-08-22', '2025-08-19', [sitting('逕付二讀(交付協商)','2025-08-15','2025-08-19','2025-08-22')], '2025-08-19T21:16:22+08:00'],
    ['排入議程的未來日期仍是預排', '2099-08-22', '2099-08-22', [sitting('排入院會(討論事項)','2025-08-15','2099-08-22')], '2025-08-15T21:16:22+08:00'],
    ['委員會排審的日期照來源', '2025-08-20', '2025-08-20', [sitting('交付審查','2025-08-15'),sitting('委員會審查','2025-08-20')], '2025-08-18T21:16:22+08:00'],
  ]
  const days = [...new Set(cases.flatMap(([,,,steps]) => steps.flatMap(s => s.日期)))]
  const items = cases.map(([,latest,,steps,fetched],n) => ({議案編號:String(202110232650000+n), 屆:11, 議案名稱:'測試', 議案類別:'法律案', '提案單位/提案委員':'測試',
    議案狀態:steps.some(s => s.狀態 === '三讀') ? '三讀' : steps[0].狀態, 最新進度日期:latest, 議案流程:steps, 資料抓取時間:fetched}))
  const {rows} = await collectAgenda(async url => Response.json(url.includes('meets?')
    ? {total:1,meets:[{會議代碼:'院會-11-6-11',會議資料:days.map(日期 => ({日期,會議地點:'議場 '+日期}))}]}
    : url.includes('agg=') ? {total:items.length,aggs:[{buckets:[{議案類別:'法律案',count:items.length}]}]} : {bills:items,total:items.length}))
  for (const [i,[name,,date]] of cases.entries())
    assert.deepEqual([rows[i].date,rows[i].latest,rows[i].room],[date,'院會','議場 '+date],name)
})

test('總預算公務部分按議決日或查核日比較，排除同號的其他教學卡', () => {
  const b = api.board.bills.find(b=>b.slug==='116-general')
  assert.equal(api.budgetTiming(b,api.board.asOf).days,30)
  assert.match(api.budgetTiming({...b,dates:[['2026-11-29','三讀']]},api.board.asOf).label,/提前 1 天/)
  assert.equal(api.budgetTiming(b,'2026-11-28').label,'距期限 2 天')
  assert.equal(api.budgetTiming(api.board.bills.find(b=>b.slug==='115-general'),api.board.asOf).days,257)
})

test('紀錄天數按台北日計，同類同狀態才比較，預排、缺日期、審完、撤回排除', () => {
  const rows=['12-01','12-10','12-22',null,'12-03','12-01','12-01','12-01'].map((d,i)=>({
    type:i===7?'請願案':'法律案',status:({4:'撤案',5:'審查完畢(逾審查期限)',6:'交付協商'})[i]||'交付審查',
    units:['財政委員會'],proposers:[],date:d?'2026-'+d:null,
  }))
  const data = api.prepareIssues({at:'2026-12-18T16:12:00Z',rows},api.board)
  assert.equal(data.asOf,'2026-12-19')
  assert.equal(data.medians.get(rows[0].group).days,13.5)
  assert.equal(data.medians.size,1)
  assert.equal(rows[0].late,false)
  assert.equal(rows[2].future,true)
  assert.equal(rows[5].late,true)
  assert.equal(api.workRole(rows[6])[1],'各黨團代表')
  assert.ok(rows.slice(2,6).every(x=>x.age===null))
})

test('同一會次多日不當成多次表決，預排分開標示', () => {
  const s = api.flowTimeline([{日期:['2026-12-18','2026-12-22'],狀態:'排入院會'}],'2026-12-19')
  assert.equal(s.match(/<li/g).length,1)
  assert.match(s,/預排 2026\/12\/22/)
})

test('交審委員會召委須同會期，不依提案人黨籍或本人所在委員會推測', () => {
  const a = {session:6, status:'交付審查', units:['司法及法制、教育及文化兩委員會']}
  const teams = api.reviewContacts(a, api.board.committees)
  assert.deepEqual(Array.from(teams,c=>c.slug),['education-culture','judiciary'])
  assert.equal(api.reviewContacts({...a,session:5},api.board.committees).length,0)
  assert.equal(api.reviewContacts({...a,status:'交付查照'},api.board.committees).length,0)
})

test('同一案點回來沿用同一查詢，錯案與限流回應不得快取', async () => {
  let hits=0
  const id='202110259680000'
  const read=runInNewContext(readFileSync('public/flow.js','utf8')+'\nreadFlow',{
    AbortSignal,fetch:async()=>{
      hits++
      if (hits===1) return new Response(null,{status:429})
      return Response.json({data:{議案編號:hits===2?'其他':id}})
    },
  })
  await assert.rejects(read(id))
  await assert.rejects(read(id))
  const [a,b]=await Promise.all([read(id),read(id)])
  assert.equal(hits,3)
  assert.equal(a,b)
  assert.equal(a.data.議案編號,id)
})

test('同號預算已核對公務部分三讀，後續提示不能要求重新查排審',()=>{
  const a = {id:'301110065670000',type:'中央政府總預算案',status:'交付審查',units:[],proposers:[]}
  api.prepareIssues({at:'2026-12-19T00:00:00Z',rows:[a]},api.board)
  assert.match(a.next,/公務部分已三讀/)
  assert.doesNotMatch(a.next,/排審/)
})

test('焦點與看板共用同一份公報核對，保留原議程日期，不能蓋掉新紀錄', async()=>{
  const {reviewedDecision}=await import('../public/decisions.js')
  const a={id:'212110273310000',session:6,type:'一般提案',title:'普發現金',units:[],proposers:[],
    date:'2026-12-22',status:'排入院會(討論事項)'}
  const newer={...a,date:'2026-12-23'}
  const changed={...a,status:'撤案'}
  api.prepareIssues({at:'2026-12-20T02:22:14Z',rows:[a,newer,changed]},api.board,reviewedDecision)
  assert.equal(a.lane,2)
  assert.equal(a.listing.date,'2026-12-22')
  assert.equal(a.date,'2026-12-18')
  assert.equal(a.future,false)
  assert.equal(a.status,'通過先予動支')
  assert.match(a.next,/發放公告/)
  assert.equal(newer.review,undefined)
  assert.equal(changed.review,undefined)
  const html=api.flowTimeline([{日期:['2026-12-18','2026-12-22'],狀態:'排入院會'}],'2026-12-20',a.review)
  assert.match(html,/議程 2026\/12\/22/)
  assert.doesNotMatch(html,/預排/)
})
