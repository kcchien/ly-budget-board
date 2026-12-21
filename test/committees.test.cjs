const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const context = {window:{}}
vm.runInNewContext(fs.readFileSync('public/data.js','utf8'),context)
const B = context.window.BOARD
const app = fs.readFileSync('public/app.js','utf8')
const stages = app.slice(app.indexOf('const STAGES'),app.indexOf('/* home committees */'))
const review = app.slice(app.indexOf('function agencyReviewList'),app.indexOf('let SCHEDULE'))
function render(rows,day='2026-12-21') {
  return vm.runInNewContext(stages+'\n'+review+'\nagencyReviewList({progress:rows})',{
    rows,B,calendarDay:()=>day,esc:s=>String(s).replaceAll('<','&lt;'),
    check:'✓',dotSvg:'●',link:(label,url)=>`<a href="${url}">${label}</a>`
  })
}
test('八卡的每筆紀錄保留原日期與來源，階段另附適用範圍與核對依據',()=>{
  assert.equal(B.committees.length,8)
  for (const c of B.committees) for (const [agency,original,date,id,r] of c.progress) {
    assert.ok(agency && original && date && id)
    assert.ok(r.scope && r.note)
    if (Number.isInteger(r.stage)) {
      assert.ok(r.stage>=0 && r.stage<=3)
      assert.ok(r.source || id.startsWith('https:'))
      if (r.source) assert.match(r.source,/#page=\d+$/)
    }
  }
})
test('同階段不同補充、同會多階段的文字和亮格共用定義',()=>{
  const rows=[['甲','原文','12/02','2026112662',{stage:1,scope:'甲',note:'部分決議'}],
    ['乙','原文','12/02','2026112662',{stage:1,scope:'乙',note:'另有保留'}],
    ['丙','原文','12/02','2026112662',{stage:0,scope:'丙',note:'詢答結束'}]]
  const html=render(rows)
  assert.equal((html.match(/class="seg now"/g)||[]).length,3)
  assert.equal((html.match(/｜逐案討論/g)||[]).length,2)
  assert.ok(html.includes('部分決議') && html.includes('另有保留') && html.includes('｜立委問、官員答'))
})
test('只有預報、過去預報與缺資料均不亮階段，預報即使誤填階段也不採用',()=>{
  const rows=[['預報','排定續審','12/23','2026121792',{kind:'scheduled',stage:2,scope:'甲',note:'預報'}],
    ['舊預報','排定續審','12/17','2026121042',{kind:'scheduled',scope:'乙',note:'結果未核對'}],
    ['缺資料','待查','12/02','2026112662',{}]]
  const html=render(rows)
  assert.ok(html.includes('預報｜預定</h5>'))
  assert.ok(html.includes('舊預報｜預定，結果待查'))
  assert.ok(html.includes('缺資料｜階段待查'))
  assert.ok(!html.includes('class="progress"'))
})
test('部分完成和保留不直接升為初審完成或協商',()=>{
  const all=B.committees.flatMap(c=>c.progress)
  for (const name of ['農業部','國發會','教育部及所屬']) assert.equal(all.find(r=>r[0]===name)[4].stage,1)
  for (const name of ['陸委會','勞動部','運安會','數位發展部、資安署']) assert.equal(all.find(r=>r[0]===name)[4].stage,null)
  for (const name of ['外交部','立法院','考試院']) assert.equal(all.find(r=>r[0]===name)[4].stage,2)
})
test('排審分開處理未取得、未列入、過期與未來多筆日期',()=>{
  const code=app.slice(app.indexOf('function scheduleHtml'),app.indexOf('function calendarNote'))
  const c=B.committees[0]
  const run=(SCHEDULE)=>vm.runInNewContext(code+'\nscheduleHtml(c)',{SCHEDULE,c,calendarDay:()=> '2026-12-21',
    meetingList:'https://www.ly.gov.tw/Pages/MeetingList.aspx?nodeid=135',link:s=>s,esc:String,shortDay:s=>s.slice(5),weekDay:()=> '一',Date})
  assert.match(run(null),/尚未取得這週/)
  const schedule={ok:true,updatedAt:new Date().toISOString(),coverage:{from:'2026-12-21',to:'2026-12-27'},committees:{[c.name]:{}},meetings:[]}
  assert.match(run(schedule),/已公布的議程未列/)
  assert.match(run({...schedule,ok:false}),/先前預報.*無法確認排審/s)
  const html=run({...schedule,meetings:['2026-12-21','2026-12-23'].map(date=>({unit:c.name,date,budget:true}))})
  assert.match(html,/data-day="2026-12-21"/)
  assert.match(html,/data-day="2026-12-23"/)
  assert.match(run({...schedule,coverage:{from:'2026-12-14',to:'2026-12-20'}}),/尚未取得這週/)
})
test('同步時列表書籤維持可聚焦、明示忙碌狀態，沿用關注清單',()=>{
  const button=(listing)=>({dataset:{watch:'內政委員會'},classList:{contains:()=>listing},attrs:{},setAttribute(k,v){this.attrs[k]=v}})
  const list=button(true),other=button(false)
  const code=app.slice(app.indexOf('function renderSubs()'),app.indexOf('async function loadSubs()'))
  vm.runInNewContext(code+'\nrenderSubs()',{
    $:s=>s==='#myWatch'?{}:null,$$:()=>[list,other],mySubs:['內政委員會'],pending:true,
    topics:{},B,bookmark:'書籤',esc:String
  })
  assert.equal(list.disabled,false)
  assert.equal(list.attrs['aria-disabled'],true)
  assert.equal(list.attrs['aria-pressed'],true)
  assert.match(list.innerHTML,/已關注/)
  assert.equal(list.attrs['aria-label'],'取消關注內政委員會')
  assert.equal(other.disabled,true)
})
