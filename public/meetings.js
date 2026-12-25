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
// pending 是這一場沒核對成功的原因，由更新程式寫入。
const pendingNote = m => m.pending ? `<p class="pending"><b>待核對</b> ${esc(m.pending)}。時間與議程請以官方預報為準。</p>` : ''
// 整份預報都不能下載提醒的原因，每一場都一樣。
function meetingSourceReason(b,now=Date.now()) {
  if (b?.calendarOK!==true) return '議程來源暫時無法讀取，保留資料僅供查核，不提供提醒下載。'
  if (b.backup) return '目前使用備份預報，請重查原件，不提供提醒下載。'
  return meetingRemindersAllowed(b,now) ? '' : '資料可能過期，請重查原件，不提供提醒下載。'
}
function meetingReminderReason(m,b,now=Date.now()) {
  if (m.pending) return '這一場還沒核對，不提供提醒下載。'
  const source=meetingSourceReason(b,now)
  if (source) return source
  const times=meetingTimes(m)
  if (!times) return '開會時間未完整公布，不提供提醒下載。'
  if (+times.start<=now) return '已到預定開會時間，不再提供提醒下載。'
  return ''
}
function meetingWeek(today=calendarDay()) {
  return {from:today,to:new Date(Date.parse(today+'T00:00:00Z')+6*86400000).toISOString().slice(0,10)}
}
// 預報涵蓋期取自資料基準日，不能由最後一場會議推算。
function meetingCoverage(b, today=calendarDay()) {
  const week=meetingWeek(today)
  const valid=/^\d{4}-\d{2}-\d{2}$/.test(b.day) && Number.isFinite(Date.parse(b.day)) && new Date(b.day).toISOString().slice(0,10)===b.day
  const data=valid?meetingWeek(b.day):null
  const from=data && (data.from>week.from?data.from:week.from)
  const to=data && (data.to<week.to?data.to:week.to)
  return {week,data,from,to,overlap:!!data && from<=to}
}
function meetingDateState(b, date, coverage=meetingCoverage(b)) {
  if (!coverage.overlap || date<coverage.from || date>coverage.to) return '未涵蓋'
  if (b.calendarOK!==true) return '來源失敗'
  return b.meetings.some(m=>m.date===date)?'有場次':'未列場次'
}
// removed 每筆是「日期|委員會|編號」。同一天同一委員會還有別場時，多半是換了編號，不當成移除。
function removedNote(removed, meetings, unit, date) {
  const days=[...new Set((removed||[]).map(k=>k.split('|')).filter(k=>(!unit || k[1]===unit) && (!date || k[0]===date) &&
    k[0]>=calendarDay() && !meetings.some(m=>m.date===k[0] && m.unit===k[1])).map(k=>k[0].slice(5).replace('-','/')+' '+k[1]))]
  return days.map(d=>`<p class="pending"><b>已移除</b> ${esc(d)}原列的會議已從立法院議程移除，可能改期或取消。</p>`).join('')
}
function meetingLink(title,url) {
  return `<a class="meeting-source" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(title)}（另開分頁）">${esc(title)}<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14 4h6v6M20 4 10 14M10 4H4v16h16v-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></a>`
}
// 收合時只列時間、委員會和標題，點開才看完整內容。每一場都適用的提醒寫在 meetingNotes()。
function meeting(m, b=brief, withDate=false) {
  const now=Date.now()
  const at=b?.previewAt||b?.at
  const video=typeof m.video==='string' && /^https:\/\/ivod\.ly\.gov\.tw\/Demand\/Meetvod\?Meet=\d+$/.test(m.video)?m.video:null
  const reason=meetingReminderReason(m,b,now)
  const reminder=!reason && meetingCalendar(m,at,new Date(now))
  const plain=s=>s.replace(/\s/g,'')
  const agenda=m.content && plain(m.content)!==plain(m.title) ? m.content : ''
  return `<details class="entry meeting">
    <summary>${withDate?`<time datetime="${esc(m.date)}">${esc(m.date.slice(5).replace('-','/'))} 週${weekDay(m.date)}</time> `:''}<span>${esc(m.time||'時間未公布')}</span> <b>${esc(m.unit)}</b>${m.pending?' <strong>待核對</strong>':''}
      <h3 class="meeting-title">${esc(m.title)}</h3></summary>
    ${pendingNote(m)}
    <dl class="meeting-meta">
      <div><dt>日期</dt><dd><time datetime="${esc(m.date)}">${esc(m.date)}（週${weekDay(m.date)}）</time><b>${meetingDayLabel(m.date)}</b></dd></div>
      <div><dt>會議室</dt><dd>${esc(m.room||'地點未公布')}</dd></div>
    </dl>
    ${video?'':'<small>尚未取得本場影片連結，不代表沒有影片。</small>'}
    <div class="actions meeting-actions">${meetingLink('官方預報與附件',m.url)}${m.pending?meetingLink('立法院會議預報清單',meetingForecast):''}${video?meetingLink('本場官方影音',video):''}
    ${reminder?`<button type="button" data-meeting-calendar="${encodeURIComponent(JSON.stringify({m,at}))}">下載行事曆</button>`:''}</div>
    ${reason && reason!==meetingSourceReason(b,now)?'<small class="meeting-reminder-note">'+esc(reason)+'</small>':''}
    ${agenda?`<h4>議程全文</h4><p class="meeting-agenda">${esc(agenda)}</p>`:''}</details>`
}
// 還沒開完的照預定時間列在前面，已過預定結束時間的收成一組。
function meetingRows(meetings, b, withDate) {
  const now=Date.now()
  const past=meetings.filter(m=>+meetingTimes(m)?.end<=now)
  const rows=list=>list.map(m=>meeting(m,b,withDate)).join('')
  return rows(meetings.filter(m=>!past.includes(m)))+
    (past.length?`<details class="meeting-past"><summary>已過預定時間的 ${past.length} 場</summary>${rows(past)}</details>`:'')
}
function meetingNotes(b) {
  const at=b?.previewAt||b?.at, source=meetingSourceReason(b)
  return `<p class="note">整理於 ${Number.isFinite(Date.parse(at))?localStamp(at,true):'時間未取得'}。預報可能臨時異動，非即時開會狀態。時間都是台灣時間，多日共用的議程請查原文。</p>
    ${source?'<p class="note meeting-reminder-note">'+source+'</p>':''}
    <details class="meeting-extra"><summary>發言資料、行事曆提醒與影音入口</summary>
      <p>本站未取得官方明列的發言順序、個別上台時間與質詢內容，請查原件附件。召委與提案人不代表下一位發言者。</p>
      ${source?'':'<p>下載的行事曆會提前 15 分鐘提醒，匯入後請確認行事曆軟體已允許通知。下載的預排不會自動更新；異動時請刪除舊事件後重新匯入。</p>'}
      <div class="actions meeting-actions">${meetingLink('官方直播列表','https://ivod.ly.gov.tw/Live')}${meetingLink('官方影音查日期與委員會','https://ivod.ly.gov.tw/Demand')}</div>
    </details>`
}
function topicMeetings(b, terms) {
  const {from,to,overlap,data,week}=meetingCoverage(b)
  const matches=overlap?b.meetings.filter(m=>m.date>=from && m.date<=to && terms.some(term=>term?.length>=2 && (m.content||m.title).includes(term))):[]
  const range=!overlap?'本批資料未涵蓋目前七天，無法確認相關場次。':b.calendarOK!==true?'議程來源暫時無法讀取，無法判斷排審；保留場次僅供查核。':`僅比對 ${from} 至 ${to} 的預報。以議題用詞配對，可能是不同案子。`
  return `<section><h2>這個議題何時開會？</h2><p>目前七天：${week.from} 至 ${week.to}。${data?`本批資料範圍：${data.from} 至 ${data.to}。`:'本批資料範圍未確認。'}${range}會議開始時間不是個別議題或發言者的上台時間，請用原件核對案名。</p>
    ${matches.length?meetingRows(matches,b,true)+meetingNotes(b):(overlap && b.calendarOK===true?`<p>${b.backup?'目前使用備份預報，':!meetingRemindersAllowed(b)?'資料可能過期，':''}實際比對範圍內沒有配對到場次，不代表沒有排審。請重查原件。</p>`:'')}
    <p>${meetingLink('查全部官方預報',meetingForecast)}</p></section>`
}
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-meeting-calendar]')
  if (!button) return
  const {m,at}=JSON.parse(decodeURIComponent(button.dataset.meetingCalendar))
  const now=Date.now()
  const reason=meetingReminderReason(m,brief,now) || (at!==(brief?.previewAt||brief?.at)?'預報版本已更新，請重查原件。':'')
  const data=!reason && meetingCalendar(m,at,new Date(now))
  if (!data) {button.textContent=reason;button.disabled=true;return}
  const url=URL.createObjectURL(new Blob([data],{type:'text/calendar;charset=utf-8'}))
  const a=document.createElement('a');a.href=url;a.download='立法院-'+m.date+'.ics';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
})
