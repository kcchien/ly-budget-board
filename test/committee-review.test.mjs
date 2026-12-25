import test from 'node:test'
import assert from 'node:assert/strict'
import '../public/committee-review.js'
import {shareModel,shareTarget,shareLinks,sharePage} from '../scripts/share.mjs'
const {summary,record}=globalThis.CommitteeReview
const row=(name,review)=>[name,'不能採用的舊結果','12/16','2026120930',review]
test('全待查不採舊摘要與預報誤填階段，也不推論全會未審',()=>{
  const c={status:'已審',stageIdx:3,progress:[row('甲',{kind:'scheduled',stage:3,scope:'甲歲出',agenda:'僅詢答'})]}
  const s=summary(c,'2026-12-22')
  assert.equal(s.state,'所列機關結果待查')
  assert.equal(s.records[0].stage,null)
  assert.equal(s.records[0].label,'預定，結果待查')
  assert.doesNotMatch(JSON.stringify(s),/已審|舊結果|未審/)
})
test('局部核實、多階段逐筆保留機關範圍，不取最高或最低階段',()=>{
  const s=summary({progress:[row('甲',{stage:0,scope:'甲部分'}),row('乙',{stage:2,scope:'乙公開部分'}),row('丙',{kind:'scheduled',scope:'丙基金'})]},'2026-12-22')
  assert.equal(s.state,'部分已初審完，部分還在審，部分結果待查')
  assert.deepEqual(s.records.map(r=>r.stage),[0,2,null])
  assert.equal(summary({progress:[row('甲',{stage:1})]},'2026-12-22').state,'所列機關還在審')
  assert.equal(summary({progress:[row('甲',{stage:2})]},'2026-12-22').state,'所列機關已初審完')
})
test('還沒列出的機關逐一點名，都列出時才說都已列出',()=>{
  const c={slug:'economy',name:'經濟委員會',progress:[row('甲',{stage:2,scope:'甲預算'})],unlisted:['乙公司','丙基金']}
  assert.equal(summary(c,'2026-12-25').coverage,'還沒列出：乙公司、丙基金。本會期查不到它們的審查紀錄。')
  assert.equal(summary({...c,unlisted:undefined},'2026-12-25').coverage,'分給這個委員會審的機關都已列出，各筆只說明所列範圍。')
  const m=shareModel(shareTarget('committees','economy'),{committeeReviewedAt:'2026-12-25',committees:[c]},null)
  assert.match(shareLinks(m,'https://example.test').text,/整理進度：所列機關已初審完（2026-12-25）\n[\s\S]*\n另有 2 個單位還沒列出，名單與原件見分享頁。$/)
  assert.match(sharePage(m,'https://example.test'),/還沒列出：乙公司、丙基金。/)
})
test('初審完另標是否須交黨團協商，同一說法用在分享文字與分享頁',()=>{
  const words={true:'須交',false:'不須交',undefined:'官方紀錄沒寫'}
  for(const talks of [true,false,undefined]) {
    const progress=[row('甲',{stage:2,talks,scope:'甲預算',note:'審查完竣'})]
    const r=record(progress[0],'2026-12-25')
    assert.deepEqual([r.label,r.talks],['初審完',words[talks]])
    const m=shareModel(shareTarget('committees','finance'),{committeeReviewedAt:'2026-12-25',committees:[{slug:'finance',name:'財政委員會',progress}]},null)
    assert.ok(shareLinks(m,'https://example.test').text.includes('：'+r.status+'\n'))
    assert.ok(sharePage(m,'https://example.test').includes('<dt>進度</dt><dd>初審完</dd><dt>黨團協商</dt><dd>'+words[talks]+'</dd>'))
  }
  // 還沒審完的不談協商，也不能因為誤填就顯示。
  assert.deepEqual([record(row('甲',{stage:0,talks:true}),'2026-12-25').talks,record(row('甲',{kind:'scheduled',stage:2,talks:true}),'2026-12-25').talks],['',''])
})
test('獨立原件即使階段待查也保留結果、範圍及來源',()=>{
  const r=record(row('甲',{stage:null,note:'本次審查完竣，2 案保留',scope:'甲公務預算',source:'https://example.test/record.pdf#page=3',page:3}),'2026-12-22')
  assert.equal(r.stage,null)
  assert.equal(r.note,'本次審查完竣，2 案保留')
  assert.match(r.source,/第 3 頁/)
  assert.equal(r.scope,'甲公務預算')
})
test('分享文字、OG、分享頁採相同判定，長字保留範圍與原件',()=>{
  const scope='核對範圍'.repeat(100)
  const catalog={committeeReviewedAt:'2026-12-21',committees:[{slug:'finance',name:'財政委員會',status:'已審',progress:[row('甲'.repeat(80),{kind:'scheduled',scope,agenda:'僅詢答'})]}]}
  const m=shareModel(shareTarget('committees','finance'),catalog,null)
  const text=shareLinks(m,'https://example.test').text,html=sharePage(m,'https://example.test')
  assert.ok(html.includes(scope));assert.ok(html.includes('預定，結果待查'));assert.doesNotMatch(text,/已審/);assert.ok(text.includes('請見分享頁'));assert.ok(text.length<200)
  assert.match(html,/og:description[^>]*所列機關結果待查/)
  assert.equal(m.date,'2026-12-21')
})

test('台北跨日與跨年統一判定，資料日期不變且預報永不亮格',()=>{
  const c={slug:'finance',name:'財政委員會',progress:[row('甲',{kind:'scheduled',stage:3,scope:'甲預算'})]}
  c.progress[0][2]='12/31'
  const catalog={committeeReviewedAt:'2026-12-21',committees:[c]}
  for(const [now,label] of [['2026-12-30T16:00:00Z','預定'],['2026-12-31T15:59:59Z','預定'],['2026-12-31T16:00:00Z','預定，結果待查']]) {
    const today=globalThis.CommitteeReview.today(Date.parse(now))
    const m=shareModel(shareTarget('committees','finance'),catalog,null,Date.parse(now))
    assert.equal(m.review.records[0].label,label)
    assert.deepEqual(m.review.records,summary(c,today).records)
    assert.equal(m.review.records[0].stage,null)
    assert.equal(m.date,'2026-12-21')
  }
  const next=row('乙',{kind:'scheduled',stage:2});next[2]='2027-01-01'
  assert.equal(record(next,'2026-12-31').label,'預定')
  assert.equal(record(next,'2027-01-02').label,'預定，結果待查')
})

test('新聞範圍與歸屬保留於短摘要，平台只帶單一本站連結',()=>{
  const c={slug:'foreign-defense',name:'外交及國防委員會',progress:[['國防部','整部會完成','12/14','https://news.example.test/article',{stage:2,scope:'報導所指國防部公開部分',note:'逐筆提案未核對'}]]}
  const m=shareModel(shareTarget('committees',c.slug),{committeeReviewedAt:'2026-12-21',committees:[c]},null)
  const links=shareLinks(m,'https://example.test')
  assert.match(links.text,/報導所指國防部公開部分；新聞報導 2026-12-14/)
  assert.match(links.text,/初審完，官方紀錄沒寫是否須交黨團協商/)
  assert.doesNotMatch(links.text,/https:|逐筆提案|整部會完成/)
  for(const key of ['threads','line']) {
    const params=new URL(links[key]).searchParams
    assert.equal(params.get('text'),links.text)
    assert.equal(params.get('url'),'https://example.test/share/committees/foreign-defense')
    assert.equal(params.getAll('url').length,1)
  }
})

test('官方會議影片不標成新聞，詳情與分享頁都附佐證連結',()=>{
  const video='https://ivod.ly.gov.tw/Play/Full/1M/17937'
  const progress=[['甲','初審完','12/24',video,{stage:2,scope:'甲公務預算',note:'依主席宣告',refs:[['新聞報導','https://news.example.test/a']]}]]
  const r=record(progress[0],'2026-12-24')
  assert.deepEqual([r.sourceKind,r.source,r.dateLabel,r.url],['議事影片','立法院議事影片','會議日期',video])
  const m=shareModel(shareTarget('committees','interior'),{committeeReviewedAt:'2026-12-24',committees:[{slug:'interior',name:'內政委員會',progress}]},null)
  assert.match(shareLinks(m,'https://example.test').text,/議事影片 2026-12-24/)
  assert.match(sharePage(m,'https://example.test'),/立法院議事影片<\/a><br><a href="https:\/\/news\.example\.test\/a">新聞報導/)
})
test('分享文字超過 250 字時只放整筆，其餘報筆數',()=>{
  const progress=Array.from({length:8},(_,i)=>row('機關'+i,{stage:2,talks:true,scope:'公務預算範圍'}))
  const m=shareModel(shareTarget('committees','finance'),{committeeReviewedAt:'2026-12-24',committees:[{slug:'finance',name:'財政委員會',progress}]},null)
  const {text}=shareLinks(m,'https://example.test')
  const shown=text.match(/^機關\d（公務預算範圍；議程 2026-12-16）：初審完，須交黨團協商$/gm)
  assert.ok(text.length<=250 && shown.length>0)
  assert.ok(text.includes('另有 '+(8-shown.length)+' 筆，見分享頁'))
})

test('一般跨日採台北午夜，跨年原件連結採會議年份',()=>{
  const r=row('甲',{kind:'scheduled',stage:3})
  for(const [now,label] of [['2026-12-16T15:59:59Z','預定'],['2026-12-16T16:00:00Z','預定，結果待查']]) {
    const today=globalThis.CommitteeReview.today(Date.parse(now))
    assert.equal(record(r,today).label,label)
    assert.equal(record(r,today).stage,null)
  }
  r[2]='2027-01-01'
  assert.equal(new URL(record(r,'2027-01-02').url).searchParams.get('meetingDate'),'116/01/01')
})
