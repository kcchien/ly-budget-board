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
