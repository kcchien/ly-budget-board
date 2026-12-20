// 人工對照議案與公報。核對日以後的進展仍要看新紀錄，不從提案文字推斷結果。
const minutes = 'https://ppg.ly.gov.tw/ppg/publications/official-gazettes-draft/11/06/46/04/details'
const records = {
  '212110273310000': {
    label:'普發現金 1 萬元', tags:['普發現金','普發1萬','普發一萬','普發萬元'],
    question:'同意先用這筆錢，就可以領了嗎？', result:'通過先予動支',
    answer:'立法院同意先動用 116 年度總預算中普發現金的經費，這叫「先予動支」。這項決議沒有訂出領錢日期，也不代表整份總預算已經三讀。',
    next:'何時、怎麼領，要再看政府的發放公告。', budget:'116-general',
    report:'https://www.cna.com.tw/news/aipl/202612180247.aspx',
  },
  '212110166990000': {
    label:'水庫設置太陽能板', tags:['水庫型光電','水庫光電','水面型光電'],
    question:'在水庫裝太陽能板，立法院決定了什麼？', result:'提案修正通過',
    answer:'院會要求行政院先停發水庫型光電執照，檢討水質安全和環評規定，送立法院審議。這項決議沒有要求拆除既有設施。',
    next:'還要到立法院報告、接受質詢，並取得立法院同意。',
    report:'https://www.cna.com.tw/news/aipl/202612180229.aspx',
  },
  '212110270900000': {
    label:'政府投資曠世智能', tags:['曠世智能'],
    question:'立法院要怎麼查這筆投資？',result:'交黨團協商',
    answer:'有黨團提議成立調查委員會。院會決定先讓各黨團談，還不能據此認定調查委員會已成立或有人違法。',
    next:'留意協商結果及後續院會紀錄。',
    report:'https://www.cna.com.tw/news/aipl/202612180217.aspx',
  },
  '212110270910000': {
    label:'地方選舉與公投的選務', tags:['選務缺失','選務改革'],
    question:'政府會到立法院說明投票作業嗎？',result:'交黨團協商',
    answer:'這份提案希望行政院和中選會到立法院報告並回答問題。院會決定先交由各黨團討論。',
    next:'等協商結果，再看是否安排專案報告。',
  },
}

// 只用於核對過的這個會次。後來的新程序不能被舊決議覆蓋。
export function reviewedDecision(a,asOf) {
  const note=records[a.id]
  if (!note || a.type!=='一般提案' || a.session!==6 || asOf<'2026-12-18' ||
      !['2026-12-18','2026-12-22'].includes(a.date) ||
      !/^(排入院會|逕付二讀)/.test(a.status) || !note.tags.some(s=>a.title.includes(s))) return null
  return {...note,decision:{date:'2026-12-18',url:minutes,result:note.result}}
}
