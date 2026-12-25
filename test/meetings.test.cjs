const {test}=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
function context() {
  const handlers={}
  class Clock extends Date {constructor(...args){super(...(args.length?args:['2026-12-21T08:00:00Z']))}static now(){return Date.parse('2026-12-21T08:00:00Z')}}
  const c=vm.createContext({Date:Clock,handlers,AbortSignal,TextEncoder,URL,Blob,setTimeout,calendarDay:()=> '2026-12-21',brief:null,
    esc:s=>String(s||'').replaceAll('<','&lt;').replaceAll('"','&quot;'),weekDay:()=> '一',localStamp:s=>s,
    link:(t,u)=>`<a href="${u}">${t}</a>`,namedSource:(t,u)=>`<a href="${u}">${t}</a>`,
    document:{addEventListener:(type,handler)=>{handlers[type]=handler}}})
  vm.runInContext(fs.readFileSync('public/meetings.js','utf8'),c)
  return c
}
const m={date:'2026-12-23',time:'09:00-12:00',unit:'內政委員會',title:'都更條例',room:'紅樓',url:'https://ppg.ly.gov.tw/ppg/sittings/123/details?meetingDate=115%2F12%2F23'}
const at='2026-12-21T08:00:00Z',now=new Date(at)
test('資料七天與台北今天七天取交集，不以最後會議日或整理時間推算',()=>{
 const c=context(),b={day:'2026-12-23',at:'2026-12-24T00:00:00Z',calendarOK:true,meetings:[{...m,date:'2026-12-24'}]}
 const range=c.meetingCoverage(b,'2026-12-24')
 assert.equal(range.from,'2026-12-24');assert.equal(range.to,'2026-12-29')
 assert.equal(c.meetingDateState(b,'2026-12-24',range),'有場次')
 assert.equal(c.meetingDateState(b,'2026-12-29',range),'未列場次')
 assert.equal(c.meetingDateState(b,'2026-12-30',range),'未涵蓋')
 assert.equal(c.meetingDateState({...b,calendarOK:false},'2026-12-29',range),'來源失敗')
 assert.equal(c.meetingDateState({...b,calendarOK:false},'2026-12-30',range),'未涵蓋')
 assert.equal(c.meetingCoverage(b,'2026-12-30').overlap,false)
 for(const day of [undefined,'invalid','2026-02-30']) assert.equal(c.meetingCoverage({...b,day}).overlap,false)
 const year=c.meetingCoverage({...b,day:'2026-12-29'},'2027-01-01')
 assert.equal(year.from,'2027-01-01');assert.equal(year.to,'2027-01-04')
})
test('議題只宣稱實際交集，無重疊與來源失敗不宣稱比對，恢復後才顯示配對結果',()=>{
 const c=context(),b={day:'2026-12-19',at,calendarOK:true,meetings:[{...m,date:'2026-12-26',title:'都更 範圍外'}]}
 assert.match(c.topicMeetings(b,['都更']),/僅比對 2026-12-21 至 2026-12-25/)
 assert.doesNotMatch(c.topicMeetings(b,['都更']),/都更 範圍外/)
 const none=c.topicMeetings({...b,day:'2026-12-14'},['都更'])
 assert.match(none,/未涵蓋目前七天/);assert.doesNotMatch(none,/比對|沒有配對到/)
 assert.doesNotMatch(c.topicMeetings({...b,calendarOK:false},['都更']),/比對|沒有配對到/)
 assert.match(c.topicMeetings({...b,day:'2026-12-21'},['都更']),/都更 範圍外/)
})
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
 const old={at,stale:true,calendarOK:true}
 const html=c.meeting({...m,chair:'測試召委',video:'https://outside.test/1'},old)+c.meetingNotes(old)
 assert.match(html,/資料可能過期/)
 assert.match(html,/未取得官方明列的發言順序/)
 assert.match(html,/不代表沒有影片/)
 assert.doesNotMatch(html,/outside.test|測試召委|data-meeting-calendar=/)
 assert.match(c.meeting({...m,video:'https://ivod.ly.gov.tw/Demand/Meetvod?Meet=123'},{at,stale:true,calendarOK:true}),/本場官方影音/)
})
test('議題使用完整議程配對，沒有結果與來源失敗分開，始終能查原件',()=>{
 const c=context(),b={day:'2026-12-21',at,stale:true,calendarOK:true,meetings:[{...m,title:'短摘要',content:'住宅法與都更條例'}]}
 assert.match(c.topicMeetings(b,['住宅法']),/短摘要/)
 assert.match(c.topicMeetings(b,['別的法']),/沒有配對到場次/)
 assert.match(c.topicMeetings({...b,calendarOK:false},['別的法']),/來源暫時無法讀取/)
 assert.match(c.topicMeetings(b,[]),/查全部官方預報/)
})

test('來源失敗但仍有未來場次時保留查核入口、警示且禁止下載',()=>{
 const c=context(),b={day:'2026-12-21',at,calendarOK:false,stale:false,meetings:[m]}
 assert.match(c.meeting(m,{...b,calendarOK:true}),/data-meeting-calendar=/)
 for(const state of [b,{...b,calendarOK:undefined},{...b,calendarOK:true,backup:true},{...b,calendarOK:true,stale:true}]) {
  const html=c.topicMeetings(state,['都更'])
  assert.doesNotMatch(html,/data-meeting-calendar=/)
  assert.match(html,/官方預報與附件/)
  assert.match(html,/來源暫時無法讀取|資料可能過期|使用備份預報/)
 }
 assert.match(c.topicMeetings(b,['都更']),/保留資料僅供查核，不提供提醒下載/)
})
test('待核對的場次寫明原因、附官方清單、不提供提醒，其他場次不受影響',()=>{
 const c=context(),b={at,calendarOK:true}
 const html=c.meeting({...m,pending:'立法院議事網 無法讀取（HTTP 400）'},b)
 assert.match(html.split('</summary>')[0],/<strong>待核對<\/strong>/)
 assert.match(html,/<b>待核對<\/b> 立法院議事網 無法讀取（HTTP 400）/)
 assert.match(html,/MeetingList\.aspx/)
 assert.match(html,/都更條例/)
 assert.doesNotMatch(html,/data-meeting-calendar=/)
 assert.doesNotMatch(c.meeting(m,b),/待核對/)
 assert.match(c.meeting(m,b),/data-meeting-calendar=/)
})
test('已移除的場次標示到開會日，同一天同一委員會還有別場就不列',()=>{
 const c=context(),removed=['2026-12-20|內政委員會|1','2026-12-23|內政委員會|2','2026-12-24|財政委員會|3']
 const all=c.removedNote(removed,[])
 assert.match(all,/12\/23 內政委員會原列的會議已從立法院議程移除，可能改期或取消/)
 assert.match(all,/12\/24 財政委員會/)
 assert.doesNotMatch(all,/12\/20/)
 assert.doesNotMatch(c.removedNote(removed,[m]),/內政/)
 assert.doesNotMatch(c.removedNote(removed,[],'財政委員會'),/內政/)
 assert.equal(c.removedNote(removed,[],null,'2026-12-25'),'')
 assert.equal(c.removedNote(undefined,[]),'')
})
test('下載當下重新核對來源狀態，不接受畫面先前產生的按鈕',()=>{
 const c=context(),button={dataset:{meetingCalendar:encodeURIComponent(JSON.stringify({m,at}))}}
 c.brief={at,calendarOK:false}
 c.handlers.click({target:{closest:()=>button}})
 assert.equal(button.disabled,true)
 assert.match(button.textContent,/議程來源暫時無法讀取/)
})
test('過期資料依台北目前七天篩選，邊界外不冒充本週場次',()=>{
 const c=context(),b={day:'2026-12-21',at,stale:true,calendarOK:true,meetings:['2026-12-20','2026-12-21','2026-12-27','2026-12-28'].map(date=>({...m,date,title:'都更 '+date}))}
 const html=c.topicMeetings(b,['都更'])
 assert.match(html,/2026-12-21 至 2026-12-27/)
 assert.match(html,/都更 2026-12-21/)
 assert.match(html,/都更 2026-12-27/)
 assert.doesNotMatch(html,/都更 2026-12-20|都更 2026-12-28|data-meeting-calendar=/)
 assert.match(c.topicMeetings({...b,meetings:[b.meetings[0]]},['都更']),/資料可能過期/)
})
test('實際讀取路徑把來源失敗標頭、靜態備份與 calendarOK 轉為禁止提醒',async()=>{
 for(const mode of ['source-failed','header','backup']) {
  const c=context()
  vm.runInContext(fs.readFileSync('public/front.js','utf8'),c)
  c.previewCalendar=null;c.showUpdateTime=()=>{}
  c.fetch=async url=>url==='/api/brief' && mode==='backup'?new Response(null,{status:503}):Response.json({at,day:'2026-12-21',topics:[{}],meetings:[m],focus:{events:[]},calendarOK:mode!=='source-failed'},{headers:mode==='header'?{'X-Agenda-Stale':'1'}:{}})
  const b=await c.getBrief()
  assert.ok(b,mode)
  assert.equal(c.meetingRemindersAllowed(b),false,mode)
  assert.doesNotMatch(c.meeting(m,b),/data-meeting-calendar=/)
  if(mode==='backup') assert.equal(b.backup,true)
  if(mode==='header') assert.equal(b.stale,true)
 }
})

test('議題摘要不沿用備份內已過期或超出七天的預排日期',()=>{
 const c=context()
 vm.runInContext(fs.readFileSync('public/front.js','utf8'),c)
 const t={recent:0,outlets:0,dates:[{date:'2026-12-20'}],first:{date:'2026-12-28'}}
 assert.equal(c.topicReason(t,{day:'2026-12-21',calendarOK:true}),'查看過去的議案')
 assert.match(c.topicReason({...t,dates:[{date:'2026-12-27'}]},{day:'2026-12-21',calendarOK:true}),/12\/27 有相關會議/)
})

test('場次先列時間、委員會與標題，點開才有日期、地點與入口，不用間隔點或文字箭頭串排',()=>{
 const c=context(),html=c.meeting(m,{at,calendarOK:true})
 const [row,body]=html.split('</summary>')
 assert.match(row,/^<details class="entry meeting">\s*<summary><span>09:00-12:00<\/span> <b>內政委員會<\/b>\s*<h3 class="meeting-title">都更條例<\/h3>$/)
 assert.match(c.meeting(m,{at,calendarOK:true},true),/<summary><time datetime="2026-12-23">12\/23 週一<\/time> <span>09:00/)
 const meta=body.match(/<dl class="meeting-meta">([\s\S]*?)<\/dl>/)[1]
 for(const label of ['日期','會議室']) assert.ok(meta.includes('<dt>'+label+'</dt>'))
 assert.equal((meta.match(/<dt>/g)||[]).length,2)
 assert.match(meta,/<time datetime="2026-12-23">/)
 assert.doesNotMatch(meta,/[・·•]/)
 assert.doesNotMatch(html,/[↗→←]/)
 assert.match(html,/<svg[^>]*aria-hidden="true"/)
 assert.match(html,/aria-label="官方預報與附件（另開分頁）"/)
 assert.equal((html.match(/href="https:\/\/ppg.ly.gov.tw/g)||[]).length,1)
 assert.match(html,/>下載行事曆<\/button>/)
 const notes=c.meetingNotes({at,calendarOK:true})
 assert.match(notes,/時間都是台灣時間/)
 assert.match(notes,/提前 15 分鐘提醒/)
 assert.match(notes,/<summary>發言資料、行事曆提醒與影音入口/)
 assert.match(notes,/召委與提案人不代表下一位發言者/)
})
test('議程全文點開才看得到，標題已是全文就不重複',()=>{
 const c=context(),b={at,calendarOK:true}
 const html=c.meeting({...m,title:'都更條例等議程',content:'一、都更條例。\r\n二、住宅法。'},b)
 assert.match(html.split('</summary>')[1],/<h4>議程全文<\/h4><p class="meeting-agenda">一、都更條例。\r\n二、住宅法。<\/p>/)
 assert.doesNotMatch(c.meeting({...m,content:'都更 條例'},b),/議程全文/)
 assert.doesNotMatch(c.meeting({...m,content:''},b),/議程全文/)
})
test('同一份清單共用的提醒只寫一次；過了預定結束時間才收成一組，進行中與時間不明的留在外面',()=>{
 const c=context(),today='2026-12-21'   // 固定時鐘是台灣時間 16:00
 const meetings=[{...m,date:today,title:'都更 已結束'},{...m,date:today,time:'14:00-17:30',title:'都更 進行中'},
  {...m,date:today,time:'',title:'都更 時間不明'},{...m,title:'都更 後天'}]
 for(const b of [{day:today,at,calendarOK:true,meetings},{day:today,at,calendarOK:true,stale:true,meetings}]) {
  const html=c.topicMeetings(b,['都更'])
  for(const note of ['預報可能臨時異動','時間都是台灣時間','個別上台時間與質詢內容','召委與提案人不代表下一位發言者'])
   assert.equal(html.split(note).length-1,1,note)
  assert.equal(html.split('資料可能過期').length-1,b.stale?1:0)
  const [open,past]=html.split('<details class="meeting-past"><summary>已過預定時間的 1 場</summary>')
  for(const title of ['進行中','時間不明','後天']) assert.ok(open.includes('都更 '+title) && !past.includes('都更 '+title),title)
  assert.ok(past.includes('都更 已結束') && !open.includes('都更 已結束'))
 }
 assert.doesNotMatch(c.topicMeetings({day:today,at,calendarOK:true,meetings:[m]},['都更']),/已過預定時間/)
})

test('提醒限制只顯示當下相符的單一原因，不重複警示',()=>{
 const c=context(),b={day:'2026-12-21',at,calendarOK:true}
 const started={...m,date:'2026-12-21'}
 const cases=[
  [started,b,'已到預定開會時間，不再提供提醒下載。'],
  [m,{...b,calendarOK:false},'議程來源暫時無法讀取，保留資料僅供查核，不提供提醒下載。'],
  [m,{...b,backup:true,stale:true},'目前使用備份預報，請重查原件，不提供提醒下載。'],
  [m,{...b,stale:true},'資料可能過期，請重查原件，不提供提醒下載。'],
  [{...m,time:''},b,'開會時間未完整公布，不提供提醒下載。'],
 ]
 for(const [record,state,reason] of cases) {
  assert.equal(c.meetingReminderReason(record,state),reason)
  const html=c.topicMeetings({day:'2026-12-21',...state,meetings:[record]},['都更'])
  assert.equal(html.split(reason).length-1,1)
  assert.doesNotMatch(html,/data-meeting-calendar=/)
  const note=html.match(/class="[^"]*meeting-reminder-note">([^<]*)/)[1]
  assert.equal(note,reason)
 }
 const html=c.meeting(started,b)
 assert.doesNotMatch(html,/來源失敗|來源暫時無法讀取|使用備份|資料可能過期|未完整公布/)
 assert.equal(c.meetingReminderReason(m,b),'')
})
test('下載當下才跨過開始時間時，只提示已到預定時間',()=>{
 const c=context(),record={...m,date:'2026-12-21'},button={dataset:{meetingCalendar:encodeURIComponent(JSON.stringify({m:record,at}))}}
 c.brief={at,calendarOK:true}
 c.handlers.click({target:{closest:()=>button}})
 assert.equal(button.textContent,'已到預定開會時間，不再提供提醒下載。')
 assert.equal(button.disabled,true)
})

test('下載前資料已換版時，只提示版本已更新',()=>{
 const c=context(),button={dataset:{meetingCalendar:encodeURIComponent(JSON.stringify({m,at:'2026-12-21T07:59:00Z'}))}}
 c.brief={at,calendarOK:true}
 c.handlers.click({target:{closest:()=>button}})
 assert.equal(button.textContent,'預報版本已更新，請重查原件。')
 assert.equal(button.disabled,true)
})
