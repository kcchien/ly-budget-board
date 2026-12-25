const test = require('node:test')
const assert = require('node:assert/strict')

const now = new Date('2026-12-18T16:00:00Z')
const row = (day, id = '2026121675') => ({
  term:'11', meetingNo:id, meetingDateDesc:'115/12/' + day + ' 09:00-17:30',
  meetingRoom:'議場', meetingUnit:'院會', meetingName:'第11次會議', meetingContent:'討論預算',
})
async function calendar(dataList) {
  const {collectCalendar} = await import('../scripts/calendar.mjs')
  return collectCalendar(async () => Response.json({dataList}), now)
}

test('七天從台北當日算起，跨日院會保留日期，同號同日去重，不把共用議程套用到每天', async () => {
  const d = await calendar([row(26), row(25), row(18), row(19), row(19)])
  assert.equal(d.at, now.toISOString())
  assert.deepEqual(d.meetings.map(x=>x.date), ['2026-12-19','2026-12-25'])
  assert.equal(d.meetings[0].title,'第11次會議')
  assert.equal(new URL(d.meetings[1].url).searchParams.get('meetingDate'),'115/12/25')
})

test('議程空白時用會議名稱，沒有編號的會議仍分開，無效日期不以會議編號替代', async () => {
  const hearing = {...row(21,''), meetingContent:' ', meetingName:'立法院第11屆第6會期內政委員會舉行「居住」公聽會'}
  const d = await calendar([hearing, {...hearing,meetingName:'考察'}, row(99,'2026122100')])
  assert.deepEqual(d.meetings.map(x => x.title),['「居住」公聽會','考察'])
  assert.equal(new URL(d.meetings[0].url).hostname, 'www.ly.gov.tw')
})

test('未列會議與來源錯誤分開', async () => {
  assert.deepEqual((await calendar([])).meetings, [])
  await assert.rejects(calendar(null), /格式異常/)
  await assert.rejects(calendar([{}]), /格式異常/)
  const {collectCalendar} = await import('../scripts/calendar.mjs')
  await assert.rejects(collectCalendar(async () => new Response(null,{status:503})), /503/)
})

async function verified(change=()=>{}) {
  const {committees,verifiedCalendar}=await import('../scripts/calendar.mjs')
  const unit=committees[0]
  const meeting=(day,id,content)=>({
    會議單位:unit,會議名稱:'立法院內政委員會',會議事由:content,日期:'2026-12-'+day,
    會議時間區間:'115/12/'+day+' 09:00-12:00',會議編號:id,委員會召集委員:'廖先翔委員',
  })
  const days=[meeting(21,'1','都市更新條例（僅詢答）'),
    meeting(23,'2','115年度中央政府總預算解凍。二、116年度中央政府總預算案關於行政院部分。'),
    meeting(23,'3','116年度中央政府總預算案（僅詢答）及（處理）')]
  const meets=committees.map(會議單位=>({會議資料:[{會議單位,日期:'2026-11-12'}]}))
  const html=Object.fromEntries(days.map(m=>[m.會議編號,
    '<title>立法院內政委員會</title>115年12月'+m.日期.slice(-2)+'日 09:00-12:00【召集人：廖先翔委員】'+
    '<span class="card-title fs-6 lh-base mb-3">'+m.會議事由+'</span>']))
  const dataList=[row(18)]
  change({days,meets,html,dataList})
  meets[0].會議資料.push(...days)
  return verifiedCalendar(async url=>{
    const u=new URL(url)
    if (u.hostname==='data.ly.gov.tw') return Response.json({dataList})
    if (u.hostname==='v2.ly.govapi.tw') return Response.json({total:8,meets})
    assert.equal(u.hostname,'ppg.ly.gov.tw')
    const page=html[u.pathname.split('/')[3]]
    return page?new Response(page):new Response(null,{status:400})
  },now)
}

test('議事網逐場核對，保留同日兩場和非預算議程，預算摘要不混入舊年度',async()=>{
  const {schedule,meetings}=await verified()
  assert.equal(schedule.coverage.verified,3)
  const c=schedule.committees.內政委員會
  assert.equal(c.count,2)
  assert.equal(c.next.date,'2026-12-23')
  assert.match(c.next.title,/116年度.*行政院/)
  assert.doesNotMatch(c.next.title,/115年度/)
  assert.match(meetings[2].title,/部分只問答/)
  assert.equal(meetings[0].chair,'廖先翔')
  assert.equal(meetings[0].budget,false)
  assert.equal(schedule.committees.財政委員會.next,null)
})
test('一場對不上、讀不到或只有一份資料列出時，只標示那一場，其他場次照常核對',async()=>{
  for (const [change,title,reason] of [
    [({days})=>days[0].日期='2026-12-22',/都市更新/,/缺少會議編號、日期/],
    [({days})=>days[0].委員會召集委員='李柏毅委員',/都市更新/,/資料不符/],
    [({html})=>html[2]=html[2].replace('行政院','司法院'),/行政院/,/資料不符/],
    [({html})=>delete html[2],/行政院/,/無法讀取（HTTP 400）/],
    [({dataList})=>dataList.push({...row(24,'4'),meetingUnit:'內政委員會',meetingContent:'116年度中央政府總預算案'}),/總預算/,/只有立法院資料集 42 列出/],
  ]) {
    const {schedule}=await verified(change)
    const [pending,...rest]=schedule.meetings.filter(m=>m.pending)
    assert.equal(rest.length,0)
    assert.match(pending.title,title)
    assert.match(pending.pending,reason)
    assert.equal(pending.video,null)
    assert.equal(schedule.coverage.expected,schedule.meetings.length)
    assert.equal(schedule.coverage.verified,schedule.meetings.length-1)
  }
})
test('同一場重複列出只留核對相符的一筆，整份會期缺一組委員會仍拒收',async()=>{
  const {schedule}=await verified(({days})=>days.unshift({...days[1],會議事由:'舊議程'}))
  assert.equal(schedule.meetings.length,3)
  assert.equal(schedule.coverage.verified,3)
  await assert.rejects(verified(({meets})=>meets.pop()),/會期資料不完整|筆數不符/)
  const {validateSchedule}=await import('../scripts/calendar.mjs')
  const before=await verified()
  assert.deepEqual(validateSchedule(before.schedule,before.meetings),['2026-12-21|內政委員會|1','2026-12-23|內政委員會|2','2026-12-23|內政委員會|3'])
  const empty=await verified(({days})=>days.length=0)
  assert.deepEqual(validateSchedule(empty.schedule,[]),[])
  before.schedule.meetings.pop()
  assert.throws(()=>validateSchedule(before.schedule,before.meetings),/涵蓋/)
})
test('財政混合議程指出哪些只問答、哪些進入處理，原文改變時不沿用註記', async()=>{
  async function summary(agency) {
    const {meetings}=await verified(({days,html})=>{
      const content='116年度中央政府總預算案臺灣金融控股。（僅詢答）四、繼續審查116年度中央政府總預算案：（處理）(一)財政部'+agency+'及所屬、國有財產署。'
      html[3]=html[3].replace(days[2].會議事由,content)
      days[2].會議事由=content
    })
    return meetings[2].title
  }
  assert.match(await summary('關務署'),/臺灣金控等只問答，關務署、國產署等處理提案/)
  assert.doesNotMatch(await summary('賦稅署'),/關務署/)
})

test('只保留原件明列的官方本場影音，完整議程供議題配對',async()=>{
  const {meetings}=await verified(({html})=>{
    html[1]+='<a href="https://ivod.ly.gov.tw/Demand/Meetvod?Meet=001234">會議影片</a>'
    html[2]+='<a href="https://outside.test/Demand/Meetvod?Meet=001234">影片</a>'
  })
  assert.equal(meetings[0].video,'https://ivod.ly.gov.tw/Demand/Meetvod?Meet=001234')
  assert.equal(meetings[1].video,null)
  assert.equal(meetings[0].content,'都市更新條例（僅詢答）')
})
