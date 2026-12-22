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
  assert.equal(s.state,'所列機關有多種階段，分項列示')
  assert.deepEqual(s.records.map(r=>r.stage),[0,2,null])
  assert.equal(summary({progress:[row('甲',{stage:1})]},'2026-12-22').state,'僅部分所列預算可確認階段')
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
  assert.match(links.text,/初審完，等協商/)
  assert.doesNotMatch(links.text,/https:|逐筆提案|整部會完成/)
  for(const key of ['threads','line']) {
    const params=new URL(links[key]).searchParams
    assert.equal(params.get('text'),links.text)
    assert.equal(params.get('url'),'https://example.test/share/committees/foreign-defense')
    assert.equal(params.getAll('url').length,1)
  }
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
