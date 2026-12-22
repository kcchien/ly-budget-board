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
  for(const value of [text,html]) {assert.ok(value.includes(scope));assert.ok(value.includes('預定，結果待查'));assert.doesNotMatch(value,/已審/)}
  assert.match(html,/og:description[^>]*所列機關結果待查/)
  assert.equal(m.date,'2026-12-21')
})
