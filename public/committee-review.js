// 瀏覽器與分享產生器共用；只依逐筆核對欄位判定，不讀舊全會摘要。
;(function(root) {
  const stages = ['立委問、官員答', '逐案討論', '初審完，等協商', '送院會決定']
  const warning = '僅列部分機關及所列預算範圍，不能代表全會；未列出的進度待查。'
  const today = (now = Date.now()) => new Date(now).toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'})
  function record([agency,,date,id,review = {}], today) {
    const scheduled = review.kind === 'scheduled'
    // 沿用 2026 年這批核對紀錄；完整日期可明確表示跨年會議。
    const day = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '2026-' + date.replace('/', '-')
    const stage = !scheduled && Number.isInteger(review.stage) && review.stage >= 0 && review.stage < stages.length ? review.stage : null
    return {agency, date, day, scheduled, stage,
      sourceKind: review.source ? '議事錄' : id.startsWith('https:') ? '新聞報導' : '議程',
      label: scheduled ? (day < today ? '預定，結果待查' : '預定') : stage === null ? '階段待查' : stages[stage],
      scope: review.scope || '該次所列預算範圍',
      note: scheduled ? '' : review.note || '', agenda: scheduled ? review.agenda || '' : '',
      url: review.source || (id.startsWith('https:') ? id : 'https://ppg.ly.gov.tw/ppg/sittings/'+id+'/details?meetingDate='+encodeURIComponent((Number(day.slice(0,4))-1911)+'/'+day.slice(5).replace('-','/'))),
      source: review.source ? '立法院議事錄'+(review.page?'第 '+review.page+' 頁':'') : id.startsWith('https:') ? '新聞報導' : '立法院議程',
      dateLabel: id.startsWith('https:') ? '報導日期' : '會議日期'}
  }
  function summary(committee, today) {
    const records = Array.from(committee.progress || [], row => record(row, today))
    const known = [...new Set(records.filter(r=>r.stage !== null).map(r=>r.stage))]
    const state = known.length > 1 ? '所列機關有多種階段，分項列示' : known.length ? '僅部分所列預算可確認階段' : records.some(r=>r.note) ? '所列機關有會後紀錄，階段待查' : '所列機關結果待查'
    return {records, state, warning}
  }
  // 分享與圖卡保留範圍和來源性質；空間不足時整筆改為查閱提示，不截掉限定詞。
  function compact(r, index) {
    const value=r.agency+'（'+r.scope+'；'+r.sourceKind+' '+r.day+'）：'+r.label
    return Array.from(value).length<=100 ? value : '第 '+(index+1)+' 筆機關範圍較長，階段與原件請見分享頁（'+r.sourceKind+' '+r.day+'）'
  }
  root.CommitteeReview = {stages, warning, today, record, summary, compact}
})(globalThis)
