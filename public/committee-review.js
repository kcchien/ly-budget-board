// 瀏覽器與分享產生器共用；只依逐筆核對欄位判定，不讀舊全會摘要。
;(function(root) {
  const stages = ['立委問、官員答', '逐案討論', '初審完', '送院會決定']
  // 有沒有審完、要不要交黨團協商是兩件事。官方紀錄沒寫要不要協商時照實說，不因此把審完的機關降為待查。
  const talkWords = {true:['須交', '須交黨團協商'], false:['不須交', '不須交黨團協商']}
  const talkUnknown = ['官方紀錄沒寫', '官方紀錄沒寫是否須交黨團協商']
  const today =(now = Date.now()) => new Date(now).toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'})
  function record([agency,,date,id,review = {}], today) {
    const scheduled = review.kind === 'scheduled'
    // 沿用 2026 年這批核對紀錄；完整日期可明確表示跨年會議。
    const day = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '2026-' + date.replace('/', '-')
    const stage = !scheduled && Number.isInteger(review.stage) && review.stage >= 0 && review.stage < stages.length ? review.stage : null
    // 官方完整會議影片不是新聞，日期也是會議日期。
    const video = !review.source && id.startsWith('https://ivod.ly.gov.tw/')
    const news = !review.source && !video && id.startsWith('https:')
    const label = scheduled ? (day < today ? '預定，結果待查' : '預定') : stage === null ? '階段待查' : stages[stage]
    const [talks, talkText] = stage === 2 ? talkWords[review.talks] || talkUnknown : ['', '']
    return {agency, date, day, scheduled, stage, refs: Array.from(review.refs || [], ref => Array.from(ref)),
      sourceKind: review.source ? '議事錄' : video ? '議事影片' : news ? '新聞報導' : '議程',
      // 有欄位的地方分列 label 與 talks，只有一行的地方用 status。
      label, talks, status: talkText ? label + '，' + talkText : label,
      scope: review.scope || '該次所列預算範圍',
      note: scheduled ? '' : review.note || '', agenda: scheduled ? review.agenda || '' : '',
      url: review.source || (id.startsWith('https:') ? id : 'https://ppg.ly.gov.tw/ppg/sittings/'+id+'/details?meetingDate='+encodeURIComponent((Number(day.slice(0,4))-1911)+'/'+day.slice(5).replace('-','/'))),
      source: review.source ? '立法院議事錄'+(review.page?'第 '+review.page+' 頁':'') : video ? '立法院議事影片' : news ? '新聞報導' : '立法院議程',
      dateLabel: news ? '報導日期' : '會議日期'}
  }
  function summary(committee, today) {
    const records = Array.from(committee.progress || [], row => record(row, today))
    const kinds = [['已初審完', r => r.stage >= 2], ['還在審', r => r.stage === 0 || r.stage === 1], ['結果待查', r => r.stage === null]]
      .filter(([, match]) => records.some(match)).map(([name]) => name)
    const state = kinds.length > 1 ? kinds.map(name => '部分' + name).join('，') : '所列機關' + (kinds[0] || '結果待查')
    // 點名還沒列出的機關，讀者才知道缺了誰。名單依立法院的審查分配表核對，見 SOURCES.md。
    const unlisted = Array.from(committee.unlisted || [])
    const missing = unlisted.length ? '另有 ' + unlisted.length + ' 個單位還沒列出' : ''
    const coverage = unlisted.length ? '還沒列出：' + unlisted.join('、') + '。本會期查不到它們的審查紀錄。' : '分給這個委員會審的機關都已列出，各筆只說明所列範圍。'
    return {records, state, missing, coverage}
  }
  // 分享與圖卡保留範圍和來源性質；空間不足時整筆改為查閱提示，不截掉限定詞。
  function compact(r, index) {
    const value=r.agency+'（'+r.scope+'；'+r.sourceKind+' '+r.day+'）：'+r.status
    return Array.from(value).length<=100 ? value : '第 '+(index+1)+' 筆機關範圍較長，階段與原件請見分享頁（'+r.sourceKind+' '+r.day+'）'
  }
  // 依序放入整筆紀錄，放不下的只報筆數；全委員會結論排在最前，因此會先保留。
  function fit(records, fits) {
    const lines=records.map(compact), rest=n=>n<lines.length?['另有 '+(lines.length-n)+' 筆，見分享頁']:[]
    let n=lines.length
    while(n>0 && !fits([...lines.slice(0,n),...rest(n)])) n--
    return [...lines.slice(0,n),...rest(n)]
  }
  root.CommitteeReview = {stages, today, record, summary, compact, fit}
})(globalThis)
