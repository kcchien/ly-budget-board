const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const context = {window:{}}
vm.runInNewContext(fs.readFileSync('public/data.js','utf8'),context)
vm.runInNewContext(fs.readFileSync('public/committee-review.js','utf8'),context)
const CommitteeReview = context.CommitteeReview
const B = context.window.BOARD
const app = fs.readFileSync('public/app.js','utf8')
const stages = app.slice(app.indexOf('const STAGES'),app.indexOf('/* home committees */'))
const review = app.slice(app.indexOf('function agencyReviewList'),app.indexOf('let SCHEDULE'))
test('席次圖例保留完整黨名與人數並以同一組換行',()=>{
  const code=app.slice(app.indexOf('function partyBar('),app.indexOf('function ccwBadge('))
  const html=vm.runInNewContext(code+'\npartyBar([{party:"無黨籍"},{party:"國民黨"},{party:"國民黨"}])',{esc:String})
  assert.match(html,/aria-label="黨派組成：無黨籍1人、國民黨2人"/)
  assert.match(html,/<div class="note party-legend"><span><span class="dot p-無黨籍" aria-hidden="true"><\/span>無黨籍 1 人<\/span><span><span class="dot p-國民黨" aria-hidden="true"><\/span>國民黨 2 人<\/span><\/div>/)
})
function render(rows,day='2026-12-21') {
  return vm.runInNewContext(stages+'\n'+review+'\nagencyReviewList({progress:rows})',{
    rows,B,CommitteeReview,calendarDay:()=>day,esc:s=>String(s).replaceAll('<','&lt;'),
    check:'✓',dotSvg:'●',link:(label,url)=>`<a href="${url}">${label}</a>`
  })
}
test('八卡的每筆紀錄保留原日期與來源，階段另附適用範圍與核對依據',()=>{
  assert.equal(B.committees.length,8)
  for (const c of B.committees) for (const [agency,original,date,id,r] of c.progress) {
    assert.ok(agency && original && date && id)
    assert.ok(r.scope && (r.kind==='scheduled' ? r.agenda : r.note))
    if (Number.isInteger(r.stage)) {
      assert.ok(r.stage>=0 && r.stage<=3)
      assert.ok(r.source || id.startsWith('https:'))
      // PDF 要帶頁碼；有些場次立法院只公布 Word 檔，沒有頁碼可帶。
      if (r.source) assert.match(r.source,/#page=\d+$|\.docx?$/)
    }
  }
})
test('紀錄日期解析後不早於總預算付委日，2027 年的紀錄要寫完整日期',()=>{
  for (const row of B.committees.flatMap(c=>c.progress)) {
    const {day}=CommitteeReview.record(row,B.committeeReviewedAt)
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(day) && day>='2026-10-02',row[0]+' '+row[2]+' 解析成 '+day+'，2027 年請寫 YYYY-MM-DD')
  }
})
test('有會後紀錄的都標出階段，主管機關不是有紀錄就是被點名還沒列出',()=>{
  for (const c of B.committees) {
    const listed=c.progress.map(([agency,,,,r])=>agency+r.scope).join('\n')
    for (const agency of c.agencies) assert.ok(listed.includes(agency) || c.unlisted?.includes(agency),c.name+'沒交代'+agency)
    for (const [agency,,,,r] of c.progress) if (r.kind!=='scheduled') assert.ok(Number.isInteger(r.stage),agency+'有會後紀錄卻沒有階段')
  }
})
test('同階段不同補充、同會多階段的文字和亮格共用定義',()=>{
  const rows=[['甲','原文','12/02','2026112662',{stage:1,scope:'甲',note:'部分決議'}],
    ['乙','原文','12/02','2026112662',{stage:1,scope:'乙',note:'另有保留'}],
    ['丙','原文','12/02','2026112662',{stage:0,scope:'丙',note:'詢答結束'}]]
  const html=render(rows)
  assert.equal((html.match(/class="seg now"/g)||[]).length,3)
  assert.equal((html.match(/class="review-stage">逐案討論/g)||[]).length,2)
  assert.ok(html.includes('部分決議') && html.includes('另有保留') && html.includes('class="review-stage">立委問、官員答'))
})
test('只有預報、過去預報與缺資料均不亮階段，預報即使誤填階段也不採用',()=>{
  const rows=[['預報','排定續審','12/23','2026121792',{kind:'scheduled',stage:2,scope:'甲',note:'預報'}],
    ['舊預報','排定續審','12/17','2026121042',{kind:'scheduled',scope:'乙',note:'結果未核對'}],
    ['缺資料','待查','12/02','2026112662',{}]]
  const html=render(rows)
  assert.ok(html.includes('<h5>預報</h5>') && html.includes('class="review-stage">預定</dd>'))
  assert.ok(html.includes('<h5>舊預報</h5>') && html.includes('class="review-stage">預定，結果待查</dd>'))
  assert.ok(html.includes('<h5>缺資料</h5>') && html.includes('class="review-stage">階段待查</dd>'))
  assert.ok(html.includes('class="progress"'))
  assert.doesNotMatch(html,/class="seg (?:now|done)"|0%|未開始/)
})
test('審完和是否須交黨團協商分開標示，紀錄沒寫的照實說',()=>{
  const all=B.committees.flatMap(c=>c.progress)
  const find=name=>CommitteeReview.record(all.find(r=>r[0]===name),'2026-12-25')
  for (const name of ['教育部及所屬','運安會','數位發展部、資安署','中央銀行','土地銀行','輸銀、債務基金','工程會、數位產業署','故宮','文化部','運動部']) {
    assert.equal(find(name).label,'初審完')
    assert.equal(find(name).talks,'官方紀錄沒寫')
  }
  for (const name of ['勞動部','環境部','農業部','國發會','陸委會','外交部','立法院','考試院',
    '僑委會','退輔會','關務署、國產署','賦稅署、各區國稅局','金管會及所屬、主計總處、審計部等']) {
    assert.equal(find(name).label,'初審完')
    assert.equal(find(name).talks,'須交')
  }
  assert.equal(find('國安局').label,'初審完')
  assert.equal(find('國安局').talks,'不須交')
  // 還在審的不談協商。
  for (const name of ['國科會','NCC','臺灣金控、臺灣菸酒、財政部印刷廠']) {
    assert.ok(find(name).stage<2)
    assert.equal(find(name).talks,'')
  }
  const html=render([['甲','原文','12/02','2026112662',{stage:2,talks:false,scope:'甲',note:'審查完竣'}]])
  assert.match(html,/class="review-stage">初審完<\/dd><\/div><div><dt>黨團協商<\/dt><dd>不須交<\/dd>/)
})
test('排審分開處理未取得、未列入、過期與未來多筆日期',()=>{
  const code=app.slice(app.indexOf('function scheduleHtml'),app.indexOf('function calendarNote'))
  const c=B.committees[0]
  const run=(SCHEDULE,full=false)=>vm.runInNewContext(fs.readFileSync('public/meetings.js','utf8')+'\n'+code+'\nscheduleHtml(c,'+full+')',{SCHEDULE,c,calendarDay:()=> '2026-12-21',
    meetingList:'https://www.ly.gov.tw/Pages/MeetingList.aspx?nodeid=135',link:s=>s,esc:String,shortDay:s=>s.slice(5),weekDay:()=> '一',Date,
    memberText:String,localStamp:String,document:{addEventListener(){}}})
  assert.match(run(null),/尚未取得這週/)
  const schedule={ok:true,updatedAt:new Date().toISOString(),coverage:{from:'2026-12-21',to:'2026-12-27'},committees:{[c.name]:{}},meetings:[]}
  assert.match(run(schedule),/已公布的議程未列/)
  assert.match(run({...schedule,ok:false}),/先前預報.*無法確認排審/s)
  const html=run({...schedule,meetings:['2026-12-21','2026-12-23'].map(date=>({unit:c.name,date,budget:true}))})
  assert.match(html,/data-day="2026-12-21"/)
  assert.match(html,/data-day="2026-12-23"/)
  assert.doesNotMatch(html,/待核對/)
  const flagged={...schedule,removed:['2026-12-22|'+c.name+'|9'],meetings:[{unit:c.name,date:'2026-12-23',budget:true,title:'審查預算',time:'09:00',room:'',url:'',pending:'立法院議事網 無法讀取（HTTP 400）'}]}
  assert.match(run(flagged),/aria-label="查看[^"]*12-23 議程，待核對"/)
  assert.match(run(flagged,true),/已移除<\/b> 12\/22 內政委員會.*待核對<\/b> 立法院議事網 無法讀取（HTTP 400）/s)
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
test('新增列表以語意欄位分開機關、進度、日期、範圍與來源，不靠符號分隔',()=>{
  const news=['甲部','整部會完成','12/14','https://news.example.test/article',{stage:2,scope:'報導所指公開部分',note:'未核對逐筆提案'}]
  const html=render([...B.committees[1].progress,news])
  assert.match(html,/<h5>國防部<\/h5>/)
  for (const field of ['進度','黨團協商','會議日期','報導日期','適用範圍','來源']) assert.ok(html.includes('<dt>'+field+'</dt>'))
  assert.match(html,/<time datetime="2026-12-14">12\/14<\/time>/)
  assert.ok(html.includes('立法院議事影片') && html.includes('新聞報導') && html.includes('立法院議事錄第 84 頁'))
  assert.ok(html.includes('未核對逐筆提案') && !html.includes('整部會完成'))
  assert.doesNotMatch(html,/[｜・→]/)
})
test('列表主按鈕只寫委員與議程，全體人數保留在席次區',()=>{
  const els={'#calendarNote':{},'#committeeList':{}}
  const code=app.slice(app.indexOf('function renderCommittees()'),app.indexOf('function backToBill()'))
  vm.runInNewContext(code+'\nrenderCommittees()',{
    $:s=>els[s],B:{committees:[B.committees[0]]},MEMBERS:{interior:[{name:'甲',party:'民進黨'}]},
    stamp:()=>'',calendarNote:()=>'',bookmark:'',conveners:()=>'',partyBar:()=>'',memberName:()=>'',ccwBadge:()=>'',ccwLegend:()=>'',
    scheduleHtml:()=>'',agencyReviewList:()=>'',applyMemberFilter:()=>{},renderSubs:()=>{}
  })
  const html=els['#committeeList'].innerHTML
  assert.match(html,/<button data-committee="interior">委員與議程<\/button>/)
  assert.match(html,/<div class="committee-seats"><b>全體委員 1 人<\/b>/)
  assert.doesNotMatch(html,/查看所有委員|→/)
})
const scheduledRow=['丁局','已逐案討論','12/16','2026121160',{kind:'scheduled',scope:'丁局公開及機密預算',agenda:'審查 116 年度預算，議程註明僅詢答。'}]
test('仍無會後結果的預報只列已核對的排定事項，不引用舊摘要或未證實結果',()=>{
  const html=render([scheduledRow])
  assert.ok(html.includes('<dt>排定事項</dt><dd>'+scheduledRow[4].agenda))
  assert.ok(html.includes('class="progress"'))
  assert.doesNotMatch(html,/class="seg (?:now|done)"|0%|未開始|黨團協商/)
  assert.doesNotMatch(html,/先前整理|原整理|只有預報|無足夠依據|這次只問答|已逐案討論/)
})
test('預報隔離舊結果文字，未知及過去預報的狀態各只說一次',()=>{
  const rows=[['預報','已完成審查','12/16','2026121160',{kind:'scheduled',stage:2,agenda:'審查預算，議程註明僅詢答。',note:'先前整理記載已完成'}],
    ['缺資料','原整理記載已逐案討論','12/02','2026112662',{}]]
  for (const row of rows) {
    const html=render([row])
    const card=html.slice(html.indexOf('<div class="agency-review">'))
    assert.equal((card.match(/待查/g)||[]).length,1)
    assert.doesNotMatch(html,/已完成|先前整理|原整理|只有預報|無足夠依據/)
    assert.match(html,/<time datetime="2026-/)
    assert.match(html,/<dt>來源<\/dt>/)
  }
})
test('點名還沒列出的機關並附分配表，整理日期另起一行',()=>{
  const html=render([])
  assert.match(html,/<span>分給這個委員會審的機關都已列出，各筆只說明所列範圍。<\/span><span><a href="https:\/\/ppg\.ly\.gov\.tw\/[^"]+\.pdf#page=3">立法院審查分配表<\/a><\/span><span>整理日期 <time datetime="(\d{4}-\d\d-\d\d)">\1<\/time>/)
  assert.doesNotMatch(html,/[・·｜]/)
  const economy=B.committees.find(c=>c.slug==='economy')
  const {list,drawer}=renderViews(economy)
  for (const view of [list,drawer]) assert.match(view,/還沒列出：台灣中油公司、台灣自來水公司、[^<]*本會期查不到它們的審查紀錄。/)
})
function renderViews(c) {
  const els={'#calendarNote':{},'#committeeList':{}}
  let drawer
  const listCode=app.slice(app.indexOf('function renderCommittees()'),app.indexOf('function backToBill()'))
  const drawerCode=app.slice(app.indexOf('function committeeDrawer('),app.indexOf("$('#drawer').addEventListener('close'",app.indexOf('function committeeDrawer(')))
  vm.runInNewContext(stages+'\n'+review+'\n'+listCode+'\n'+drawerCode+'\nrenderCommittees();committeeDrawer(c)',{
    c,CommitteeReview,B:{...B,committees:[c]},MEMBERS:JSON.parse(fs.readFileSync('public/members.json','utf8')),
    $:s=>els[s],openDrawer:html=>{drawer=html},backToBill:()=>'',stamp:()=>'',ICONS:{},bookmark:'',
    conveners:()=>'',partyBar:()=>'',memberName:n=>n,ccwBadge:()=>'',ccwLegend:()=>'',applyMemberFilter:()=>{},renderSubs:()=>{},
    calendarNote:()=>'',scheduleHtml:()=>'<h3>開會預報</h3>',calendarDay:()=> '2026-12-21',
    esc:String,check:'✓',dotSvg:'●',link:(label,url)=>`<a href="${url}">${label}</a>`
  })
  return {list:els['#committeeList'].innerHTML,drawer}
}
test('列表與詳情共用紀錄，保留排定事項、日期及來源而不回讀舊結果',()=>{
  const c={...B.committees[1],progress:[...B.committees[1].progress,scheduledRow]}
  const {list,drawer}=renderViews(c)
  for (const row of c.progress) {
    const agency=render([row]).match(/<div class="agency-review">[\s\S]*<\/div><\/section>/)[0].replace(/<\/section>$/,'')
    assert.ok(list.includes(agency))
    assert.ok(drawer.includes(agency))
  }
  assert.ok(drawer.includes('預定，結果待查'))
  assert.doesNotMatch(drawer,/這次只問答|已逐案討論|先前整理|原整理|class="status"/)
  const records=drawer.indexOf('class="agency-reviews"')
  assert.ok(drawer.indexOf('全體委員（')<drawer.indexOf('id="drawerSchedule"'))
  assert.ok(drawer.indexOf('id="drawerSchedule"')<records)
  assert.doesNotMatch(drawer.slice(0,records),/class="progress"/)
  assert.ok(drawer.includes('data-member="'))
  assert.ok(drawer.includes('data-share-kind="committees"'))
  assert.ok(drawer.includes('data-watch="'+c.name+'"'))
})

test('未知階段保留四格與標籤，進度條在日期之前',()=>{
  const html=render([['甲','待查','12/17','2026121042',{kind:'scheduled',scope:'甲',agenda:'續審'}]])
  assert.equal((html.match(/class="seg "/g)||[]).length,4)
  assert.match(html,/aria-label="審查階段：未確認審查階段"/)
  for(const label of ['立委問、官員答','逐案討論','初審完','送院會決定']) assert.ok(html.includes('<span>'+label+'</span>'))
  assert.ok(html.indexOf('class="review-stage"')<html.indexOf('class="progress"'))
  assert.ok(html.indexOf('class="progress"')<html.indexOf('<dt>會議日期</dt>'))
})

function badgeContext(session='第11屆第5會期') {
  return {B:{ccw:{session,excellent:['甲'],watch:['乙']}},esc:String,link:label=>label,$:()=>({})}
}
const badgeCode=app.slice(app.indexOf('function ccwMark'),app.indexOf('function conveners'))
test('兩類標記與未列入名單者，外觀及可及名稱各自明確',()=>{
  const ctx=badgeContext()
  const excellent=vm.runInNewContext(badgeCode+'\nccwBadge("甲")',ctx)
  const watch=vm.runInNewContext(badgeCode+'\nccwBadge("乙")',ctx)
  const other=vm.runInNewContext(badgeCode+'\nccwBadge("丙")',ctx)
  assert.match(excellent,/aria-label="公督盟第11屆第5會期優秀立委"/)
  assert.match(excellent,/<span aria-hidden="true">5<\/span>/)
  assert.match(watch,/aria-label="公督盟第11屆第5會期待觀察"/)
  assert.match(watch,/<span aria-hidden="true">待觀察<\/span>/)
  assert.doesNotMatch(watch,/ccw-medal|優秀立委/)
  assert.equal(other,'')
})
test('姓名與圖例共用現有會期，示例不重複朗讀評鑑名稱',()=>{
  const ctx=badgeContext('第12屆第7會期')
  const html=vm.runInNewContext(badgeCode+'\nccwLegend()',ctx)
  const badge=vm.runInNewContext(badgeCode+'\nccwBadge("甲")',ctx)
  assert.match(badge,/aria-label="公督盟第12屆第7會期優秀立委"/)
  assert.match(badge,/<span aria-hidden="true">7<\/span>/)
  assert.match(html,/公督盟第12屆第7會期民間評鑑/)
  assert.match(html,/ccw-medal" aria-hidden="true"/)
  assert.match(html,/watchb" aria-hidden="true"/)
  assert.doesNotMatch(html,/role="img"|aria-label=/)
  assert.match(html,/優秀立委，數字代表會期/)
  assert.match(html,/待觀察：/)
  assert.doesNotMatch(app,/公督盟第 5 會期|評鑑採第 5 會期/)
  assert.equal((app.match(/\$\{ccwLegend\(\)\}/g)||[]).length,1)
  assert.match(app,/\$\('#ccwLegend'\)\.innerHTML = ccwLegend\(\)/)
})
