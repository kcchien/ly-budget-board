import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeBrief,subjects,areas} from '../scripts/brief.mjs'
import {onRequestPost} from '../functions/api/interest.js'

const now = new Date('2026-12-18T17:00:00Z')
const row = (id,date,title='住宅法修正草案') => ({
  id,date,title,units:['內政'],type:'法律案',org:'測試',status:'交付審查',
})
const agenda = {at:now.toISOString(),rows:[
  row('01','2026-12-18'),row('02','2026-12-20'),row('03','2026-12-12'),
  row('04','2026-12-13'),row('05','2026-12-26'),row('06',null),
  {...row('07','2026-12-19'),type:'其他案'},
]}
const article = (name,date='2026-12-19')=>({name,date,title:'租屋市場'})
test('議題分類不影響總案號，過去七天與預排分開，同一家媒體不重複計分',()=>{
  const data = makeBrief(agenda,{articles:[article('甲'),article('甲'),article('乙','2026-12-12')]},
    {meetings:[{date:'2026-12-25',title:'住宅法'}]},now,{housing:110})
  assert.equal(data.day,'2026-12-19')
  assert.equal(data.total,7)
  const [t] = data.topics
  assert.equal(t.total,6)
  assert.deepEqual(t.points,[26,5,20,8.5,10])
  assert.equal(t.recent,2)
  assert.equal(t.first.id,'02')
  assert.equal(t.planned,1)
  assert.deepEqual(t.picks.map(a=>a.id),['01'])
  assert.deepEqual(data.updates.map(a=>a.id),['01'])
})
test('來源中斷不造新聞和會議，僅有未來案號不當成近期進度',()=>{
  const b = makeBrief({...agenda,rows:[row('01','2026-12-20')]},null,null,now)
  assert.equal(b.calendarOK,false)
  assert.deepEqual(b.topics[0].points,[0,0,10,4.5,0])
  assert.deepEqual(b.updates,[])
})
test('議題路徑唯一，職稱出現在車禍新聞不計入護理議題',()=>{
  const paths = [...areas,...subjects].map(x=>x[0])
  assert.equal(paths.length,new Set(paths).size)
  const b = makeBrief({...agenda,rows:[row('01','2026-12-13','護理人員法')]},
    {articles:[{...article('甲'),title:'護理師遇車禍'}]},null,now)
  assert.equal(b.topics[0].outlets,0)
})
test('推薦只接受同站、已知議題和明示動作，儲存每日總數並設期限',async()=>{
  let written
  const env = {SUBS:{get:async()=>null,put:async(...args)=>{written=args}}}
  const post = (topic,origin='https://demo.test',flag='1')=>onRequestPost({env,
    request:new Request('https://demo.test/api/interest?topic='+topic,{method:'POST',headers:{origin,'X-Topic-Vote':flag}})})
  for (const result of [await post('other'),await post('housing','https://outside.test'),await post('housing','https://demo.test','0')])
    assert.equal(result.status,400)
  assert.equal(written,undefined)
  assert.equal((await post('housing')).status,200)
  assert.match(written[0],/^topic-vote:\d{4}-\d\d-\d\d:housing$/)
  assert.deepEqual(written.slice(1),['1',{expirationTtl:691200,metadata:{count:1}}])
})

test('勞退公聽會不能視為國民年金修法的排審',()=>{
  const b = makeBrief({...agenda,rows:[row('01','2026-12-13','國民年金法修正草案'),row('02','2026-12-14','勞工退休金條例')]},null,
    {meetings:[{date:'2026-12-21',title:'勞工退休金公聽會'}]},now)
  assert.equal(b.topics.find(t=>t.id==='retire').dates.length,1)
  assert.equal(b.topics.find(t=>t.id==='pension').dates.length,0)
})

const focus = (rows,articles=[],votes={}) => makeBrief({at:now.toISOString(),rows},{articles},null,now,votes).focus
test('生活分類之外的案子也能入選，同法不同案號合併且不加分，預排不推定已議決',()=>{
  const a=row('100','2026-12-19','「河川保育法第二條修正草案」')
  const b={...row('101','2026-12-20','「河川保育法部分條文修正草案」'),status:'三讀通過'}
  const c={...row('102','2026-12-20','「河川保育法部分條文修正草案」'),type:'一般提案',status:'三讀通過'}
  const result=focus([a,b,c])
  assert.equal(result.rows,3)
  assert.equal(result.count,2)
  assert.deepEqual(result.events[0].ids,['100','101'])
  assert.equal(result.events[0].score,focus([a]).events[0].score)
  assert.equal(result.events[0].atStage,1)
  assert.equal(result.events[1].stage,'預排')
  assert.equal(result.events[1].points[1],5)
  assert.equal(focus([row('1','2026-12-12'),row('2','2026-12-26')]).count,0)
})
test('同一部法律的增訂、刪除和部分修正只列一題，施行法是另一部',()=>{
  const law=(id,title)=>row(id,'2026-12-19','「'+title+'」，請審議案。')
  const {events}=focus([law('100','癌症防治法第十六條條文修正草案'),law('101','癌症防治法增訂第九條之一及第九條之二條文草案'),
    law('102','癌症防治法刪除第二條條文草案'),law('103','中華民國刑法刪除第九十條條文草案'),law('104','中華民國刑法施行法部分條文修正草案')])
  assert.deepEqual(events.map(e=>[e.label,e.ids.length]),[['癌症防治法',3],['中華民國刑法',1],['中華民國刑法施行法',1]])
})
test('預算決議的書面報告同一年度合成一題，審查完畢也不和法案拿一樣的進度分',()=>{
  const report=(id,title)=>({...row(id,'2026-12-19',title),type:'預(決) 算決議案、定期報告',status:'審查完畢'})
  const {events,rows}=focus([row('200','2026-12-17','「河川保育法第二條修正草案」'),
    report('100','函，為115年度中央政府總預算決議，檢送歲出第20款第3項書面報告，請查照案。'),
    report('101','函，為115年度中央政府總預算附屬單位預算決議，檢送交通作業基金書面報告，請查照案。'),
    report('102','函，為114年度中央政府總預算決議，檢送書面報告，請查照案。'),
    report('103','函送115年第3季媒體政策及業務宣導執行情形表，請查照案。')])
  assert.equal(rows,5)
  assert.deepEqual(events.map(e=>[e.label,e.ids.length,e.points[1]]),[['河川保育法',1,12],['115 年度總預算決議的書面報告',2,5],
    ['114 年度總預算決議的書面報告',1,5],['特別預算決議與定期報告',1,5]])
  assert.match(events[1].answer,/不是法案/)
  assert.equal(events[1].decision,undefined)
})
test('送審案和委員會審查報告是同一件事，只列一題',()=>{
  const fund=(id,title,status)=>({...row(id,'2026-12-19',title),type:'法人預(決)算案',status})
  const {events}=focus([fund('100','函送財團法人臺灣更生保護會116年度預算書案。','審查完畢'),
    fund('101','報告審查法務部函送財團法人臺灣更生保護會116年度預算書案。','交付協商')])
  assert.equal(events.length,1)
  assert.deepEqual(events[0].ids,['100','101'])
  assert.match(events[0].label,/^財團法人臺灣更生保護會/)
})
test('公報決議有日期與案號限制，提案文字不能當成已通過的決議',()=>{
  const a={...row('212110273310000','2026-12-22','116年度中央政府總預算案普發現金'),type:'一般提案',session:6,status:'排入院會(討論事項)'}
  const [e]=focus([a]).events
  assert.equal(e.date,'2026-12-18')
  assert.equal(e.entries[0].date,'2026-12-22')
  assert.match(e.answer,/沒有訂出/)
  assert.equal(e.points[3],0)
  for (const change of [{id:'100'},{session:5},{title:'其他事項'}])
    assert.equal(focus([{...a,...change}]).events[0].stage,'預排')
  const later=new Date('2027-01-03T03:00:00Z')
  assert.equal(makeBrief({at:later.toISOString(),rows:[a]},null,null,later).focus.count,0)
})
test('新聞按網址去重，跨來源與近期增加才加分，限制推薦分數及機關名稱誤配',()=>{
  const a=row('7','2026-12-18','「河川保育法修正草案」')
  const report={...article('甲'),title:'河川保育法',url:'a'}
  const replay=focus([a],[report,report,{...report,name:'乙',url:'b'},{...report,date:'2026-12-12',url:'c'}],{'event-7':200})
  assert.deepEqual(replay.events[0].points,[17,12,0,19,10])
  assert.equal(replay.events[0].articles.length,2)
  assert.equal(focus([a],[report,report]).events[0].points[3],6)
  assert.equal(focus([row('8','2026-12-19','保險局書面報告')]).events[0].points[2],0)
})
test('公開事件才能推薦，預覽與不在清單的案號不寫入',async()=>{
  const id='event-212110273310000'
  const written=[]
  const store={get:async k=>k==='publication:v1'?{current:{id:'a'}}:k==='snapshot:a:brief'?{focus:{events:[{id}]}}:null,
    put:async k=>written.push(k)}
  const post=(key,preview)=>onRequestPost({env:{SUBS:store,PUBLIC_DATA_ORIGIN:preview},
    request:new Request('https://demo.test/api/interest?topic='+key,{method:'POST',headers:{origin:'https://demo.test','X-Topic-Vote':'1'}})})
  assert.equal((await post(id,true)).status,400)
  assert.equal((await post('event-000000000000000')).status,400)
  assert.equal((await post(id)).status,200)
  assert.equal(written.length,1)
})
