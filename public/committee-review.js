// 瀏覽器與分享產生器共用；只依逐筆核對欄位判定，不讀舊全會摘要。
;(function(root) {
  const stages = ['立委問、官員答', '逐案討論', '初審完，等協商', '送院會決定']
  const warning = '僅列部分機關及所列預算範圍，不能代表全會；未列出的進度待查。'
  function record([agency,,date,id,review = {}], today) {
    const scheduled = review.kind === 'scheduled'
    const day = '2026-' + date.replace('/', '-')
    const stage = !scheduled && Number.isInteger(review.stage) && review.stage >= 0 && review.stage < stages.length ? review.stage : null
    return {agency, date, day, scheduled, stage,
      label: scheduled ? (day < today ? '預定，結果待查' : '預定') : stage === null ? '階段待查' : stages[stage],
      scope: review.scope || '該次所列預算範圍',
      note: scheduled ? '' : review.note || '', agenda: scheduled ? review.agenda || '' : '',
      url: review.source || (id.startsWith('https:') ? id : 'https://ppg.ly.gov.tw/ppg/sittings/'+id+'/details?meetingDate='+encodeURIComponent('115/'+date)),
      source: review.source ? '立法院議事錄'+(review.page?'第 '+review.page+' 頁':'') : id.startsWith('https:') ? '新聞報導' : '立法院議程',
      dateLabel: id.startsWith('https:') ? '報導日期' : '會議日期'}
  }
  function summary(committee, today) {
    const records = Array.from(committee.progress || [], row => record(row, today))
    const known = [...new Set(records.filter(r=>r.stage !== null).map(r=>r.stage))]
    const state = known.length > 1 ? '所列機關有多種階段，分項列示' : known.length ? '僅部分所列預算可確認階段' : records.some(r=>r.note) ? '所列機關有會後紀錄，階段待查' : '所列機關結果待查'
    return {records, state, warning}
  }
  root.CommitteeReview = {stages, warning, record, summary}
})(globalThis)
