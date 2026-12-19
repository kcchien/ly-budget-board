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
