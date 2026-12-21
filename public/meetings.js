// 僅使用已擷取的官方預報；召委、提案人與議程不是發言名單。
const meetingForecast = 'https://www.ly.gov.tw/Pages/MeetingList.aspx?nodeid=135'
function meetingDayLabel(date, today=calendarDay()) {
  const tomorrow=new Date(Date.parse(today+'T00:00:00Z')+86400000).toISOString().slice(0,10)
  return date===today?'今天':date===tomorrow?'明天':date<today?'已過預報日期':'預排'
}
function meetingTimes(m) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(m.date) || !Number.isFinite(Date.parse(m.date)) || new Date(m.date).toISOString().slice(0,10)!==m.date) return null
  const time=/^(\d{2}:\d{2})\s*[-–～~]\s*(\d{2}:\d{2})$/.exec(m.time||'')
  if (!time || time.slice(1).some(t=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) return null
  const start=new Date(m.date+'T'+time[1]+':00+08:00'), end=new Date(m.date+'T'+time[2]+':00+08:00')
  return end>start ? {start,end} : null
}
function meetingCalendar(m, at, now=new Date()) {
  const times=meetingTimes(m)
  if (!times || times.start<=now || !Number.isFinite(Date.parse(at))) return null
  const quote=s=>String(s||'').replaceAll('\\','\\\\').replace(/\r?\n/g,'\\n').replaceAll(';','\\;').replaceAll(',','\\,')
  const stamp=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')
  const uid=encodeURIComponent(m.url+'|'+m.date+'|'+m.time)+'@ly-budget-board'
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ly-budget-board//Meeting//ZH-TW','CALSCALE:GREGORIAN','BEGIN:VEVENT',
    'UID:'+uid,'DTSTAMP:'+stamp(new Date(at)),'DTSTART:'+stamp(times.start),'DTEND:'+stamp(times.end),
    'SUMMARY:'+quote(m.unit+'：'+m.title),'LOCATION:'+quote(m.room),
    'DESCRIPTION:'+quote('預排，非個別發言時間。資料整理於 '+at+'。下載後不會自動更新；出發前請重查原件。\n'+m.url),
    'URL:'+quote(m.url),'STATUS:TENTATIVE','BEGIN:VALARM','TRIGGER:-PT15M','ACTION:DISPLAY','DESCRIPTION:立法院會議將於 15 分鐘後預定開始','END:VALARM','END:VEVENT','END:VCALENDAR']
  // RFC 5545 每一實體行最多 75 個位元組，避免中文被截斷。
  const fold=line=>{let out='',bytes=0;for(const c of line){const size=new TextEncoder().encode(c).length;if(bytes+size>75){out+='\r\n ';bytes=1}out+=c;bytes+=size}return out}
  return lines.map(fold).join('\r\n')+'\r\n'
}
function meetingRemindersAllowed(b, now=Date.now()) {
  const age=now-Date.parse(b?.previewAt||b?.at)
  return b?.calendarOK===true && !b.stale && !b.backup && age>=0 && age<=4*3600000
}
function meetingWeek(today=calendarDay()) {
  return {from:today,to:new Date(Date.parse(today+'T00:00:00Z')+6*86400000).toISOString().slice(0,10)}
}
function meeting(m, b=brief) {
  const at=b?.previewAt||b?.at
  const stale=b?.stale || !Number.isFinite(Date.parse(at)) || Date.now()-Date.parse(at)>4*3600000
  const video=typeof m.video==='string' && /^https:\/\/ivod\.ly\.gov\.tw\/Demand\/Meetvod\?Meet=\d+$/.test(m.video)?m.video:null
  const reminder=meetingRemindersAllowed(b) && meetingCalendar(m,at)
  return `<div class="entry meeting"><small>${meetingDayLabel(m.date)} ・ ${esc(m.date)} 週${weekDay(m.date)} ・ ${esc(m.time||'時間未公布')}（台灣時間） ・ ${esc(m.unit)}${m.room?' ・ '+esc(m.room):''}</small>
    ${namedSource(m.title,m.url,'官方會議預報')}
    <small>${b?.calendarOK!==true?'議程來源暫時無法讀取，保留資料僅供查核，不提供提醒下載。':''}${stale||b?.backup?'資料可能過期，請重查原件。':''}整理於 ${Number.isFinite(Date.parse(at))?localStamp(at,true):'時間未取得'}。預報可能臨時異動，非即時開會狀態。</small>
    <p class="note">本站未取得官方明列的發言順序、個別上台時間與質詢內容，請查原件附件。召委與提案人不代表下一位發言者。</p>
    <div class="actions">${link('官方預報與附件',m.url)}${video?link('本場官方影音',video):link('到本場原件找會議影片',m.url)}${link('官方直播列表','https://ivod.ly.gov.tw/Live')}</div>
    ${video?'':'<small>尚未取得本場影片連結，不代表沒有影片。原件若未附影片，可到'+link('官方影音查日期與委員會','https://ivod.ly.gov.tw/Demand')+'。</small>'}
    ${reminder?`<div class="actions"><button type="button" data-meeting-calendar="${encodeURIComponent(JSON.stringify({m,at}))}">下載行事曆（提前 15 分鐘提醒）</button></div><small>匯入後由行事曆軟體提醒，請確認已允許通知。下載的預排不會自動更新；異動時請刪除舊事件後重新匯入。</small>`:'<small>議程來源失敗、使用備份、時間未完整公布、已到預定開會時間或資料過期時，不提供提醒下載。</small>'}</div>`
}
function topicMeetings(b, terms) {
  const {from,to}=meetingWeek()
  const matches=b.meetings.filter(m=>m.date>=from && m.date<=to && terms.some(term=>term?.length>=2 && (m.content||m.title).includes(term)))
  return `<section><h2>這個議題何時開會？</h2><p>比對 ${from} 至 ${to} 的七天預報，排除範圍外場次。以議題用詞配對，可能是不同案子。會議開始時間不是個別議題或發言者的上台時間，請用原件核對案名。</p>
    ${b.calendarOK!==true?'<p role="status">議程來源暫時無法讀取，保留資料僅供查核，不提供提醒下載。</p>':b.stale||b.backup?'<p role="status">資料可能過期，僅列目前七天範圍內的舊預報，請重查原件。</p>':''}
    ${matches.map(m=>meeting(m,b)).join('') || `<p>${b.calendarOK?'這批七天預報沒有配對到場次，不代表沒有排審。':'議程來源暫時無法讀取，無法判斷排審。'}</p>`}
    <p>${link('查全部官方預報',meetingForecast)}</p></section>`
}
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-meeting-calendar]')
  if (!button) return
  const {m,at}=JSON.parse(decodeURIComponent(button.dataset.meetingCalendar))
  const data=meetingRemindersAllowed(brief) && at===(brief.previewAt||brief.at) && meetingCalendar(m,at)
  if (!data) {button.textContent='來源狀態未確認、預報已過期或已到開會時間，請重查原件';button.disabled=true;return}
  const url=URL.createObjectURL(new Blob([data],{type:'text/calendar;charset=utf-8'}))
  const a=document.createElement('a');a.href=url;a.download='立法院-'+m.date+'.ics';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
})
