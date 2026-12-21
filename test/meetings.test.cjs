const {test}=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
function context() {
  const c=vm.createContext({Date,TextEncoder,URL,Blob,setTimeout,calendarDay:()=> '2026-12-21',brief:null,
    esc:s=>String(s||'').replaceAll('<','&lt;').replaceAll('"','&quot;'),weekDay:()=> '一',localStamp:s=>s,
    link:(t,u)=>`<a href="${u}">${t}</a>`,namedSource:(t,u)=>`<a href="${u}">${t}</a>`,
    document:{addEventListener(){}}})
  vm.runInContext(fs.readFileSync('public/meetings.js','utf8'),c)
  return c
}
const m={date:'2026-12-23',time:'09:00-12:00',unit:'內政委員會',title:'都更條例',room:'紅樓',url:'https://ppg.ly.gov.tw/ppg/sittings/123/details?meetingDate=115%2F12%2F23'}
const at='2026-12-21T08:00:00Z',now=new Date(at)
test('行事曆用台北時間轉 UTC，含 15 分鐘提醒、預排及原件，不自動更新',()=>{
 const c=context(),data=c.meetingCalendar(m,at,now)
 assert.match(data,/DTSTART:20261223T010000Z/)
 assert.match(data,/DTEND:20261223T040000Z/)
 assert.match(data,/TRIGGER:-PT15M/)
 assert.match(data,/STATUS:TENTATIVE/)
 assert.match(data.replace(/\r\n /g,''),/下載後不會自動更新/)
 assert.match(data.replace(/\r\n /g,''),/URL:https:\/\/ppg.ly.gov.tw/)
 assert.equal(c.meetingCalendar(m,at,new Date('2026-12-23T01:00:00Z')),null)
 for(const time of ['', '09:00','25:00-26:00','12:00-09:00']) assert.equal(c.meetingCalendar({...m,time},at,now),null)
})
test('中文長行遵守 75 位元組，跳脫換行與分號，避免事件注入',()=>{
 const c=context(),data=c.meetingCalendar({...m,title:'長議程'.repeat(70)+'\nBEGIN:VEVENT;甲,乙'},at,now)
 assert.ok(data.split('\r\n').every(l=>Buffer.byteLength(l)<=75))
 assert.equal(data.split('\r\n').filter(l=>l==='BEGIN:VEVENT').length,1)
 assert.match(data.replace(/\r\n /g,''),/\\nBEGIN:VEVENT\\;甲\\,乙/)
})
test('今日明日按台北日期；發言、影音、過期狀態不冒充已確認',()=>{
 const c=context()
 assert.equal(c.meetingDayLabel('2026-12-21'),'今天')
 assert.equal(c.meetingDayLabel('2026-12-22'),'明天')
 const html=c.meeting({...m,chair:'測試召委',video:'https://outside.test/1'},{at,stale:true})
 assert.match(html,/資料可能過期/)
 assert.match(html,/未取得官方明列的發言順序/)
 assert.match(html,/不代表沒有影片/)
 assert.doesNotMatch(html,/outside.test|測試召委|data-meeting-calendar=/)
 assert.match(c.meeting({...m,video:'https://ivod.ly.gov.tw/Demand/Meetvod?Meet=123'},{at,stale:true}),/本場官方影音/)
})
test('議題使用完整議程配對，沒有結果與來源失敗分開，始終能查原件',()=>{
 const c=context(),b={at,stale:true,calendarOK:true,meetings:[{...m,title:'短摘要',content:'住宅法與都更條例'}]}
 assert.match(c.topicMeetings(b,['住宅法']),/短摘要/)
 assert.match(c.topicMeetings(b,['別的法']),/沒有配對到場次/)
 assert.match(c.topicMeetings({...b,calendarOK:false},['別的法']),/來源暫時無法讀取/)
 assert.match(c.topicMeetings(b,[]),/查全部官方預報/)
})
