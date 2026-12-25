import '../public/committee-review.js'
import {reviewedDecision} from '../public/decisions.js'
import {shareHeading,agendaCategory} from './share-heading.mjs'
export const shareKinds=['agenda','board','committees']
export const escapeHTML=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export function shareTarget(kind,id) {
  if (!shareKinds.includes(kind) || !(kind==='agenda'?/^\d{15}$/:/^[a-z0-9]+(?:-[a-z0-9]+)*$/).test(id)) return null
  return {kind,id,path:'/share/'+kind+'/'+id,hash:'#'+kind+'/'+id}
}
const day=at=>Number.isFinite(Date.parse(at))?new Date(at).toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'}):''
export function shareModel(target,catalog,agenda,now=Date.now(),stale=false,comparison=null) {
  const {kind,id}=target
  if (kind==='agenda') {
    const row=agenda?.rows?.find(row=>row.id===id)
    if (!row) return null
    const date=day(agenda.at)
    const reviewed=reviewedDecision(row,date)
    const different=comparison?.check?.differences?.some(item=>item.id===id)
    const status=reviewed?.result || (different?'來源不同，待核對':row.status)
    const fresh=!stale && Number.isFinite(Date.parse(agenda.at)) && now>=Date.parse(agenda.at) && now-Date.parse(agenda.at)<4*3600000
    return {...target,title:row.title,category:agendaCategory(row.type),billNo:id,heading:shareHeading(kind,reviewed?.question || row.title,row.type),identity:agendaCategory(row.type)+'（案號 '+id+'）',
      state:(fresh?'來源記載：':'歷史紀錄：')+status,
      cardNote:reviewed?.next || '審查完畢不等於三讀通過，請核對原文。',
      description:reviewed?.answer || '查看案名、分工與原始文件。',
      date:date || '時間待查',warning:fresh?'議案欄位可能晚於實際進度，請核對原文。':'更新未確認，請到議案詳情核對最新進度與來源。',fresh}
  }
  const row=(kind==='board'?catalog.bills:catalog.committees).find(row=>row.slug===id)
  if (!row) return null
  const date=day(kind==='board'?catalog.asOf:(catalog.committeeReviewedAt || catalog.reviewedAt))
  const review=kind==='committees'?globalThis.CommitteeReview.summary(row,globalThis.CommitteeReview.today(now)):null
  let cardNote=kind==='board'?'同案號可能含多筆預算，須分開核對。':'排入議程不代表已議決，請查會後紀錄。'
  if(kind==='board' && id.endsWith('-general') && row.deadline && date) {
    const vote=row.dates?.find(([,label])=>label.startsWith('三讀'))?.[0]
    const days=Math.round((Date.parse(vote || date)-Date.parse(row.deadline))/86400000)
    if(days>0) cardNote=vote?'公務預算：晚 '+days+' 天三讀（'+vote+'）':'公務預算：截至 '+date+' 逾期 '+days+' 天'
  }
  return {...target,...(review?{review}:{}),cardNote:review?review.coverage:cardNote,title:kind==='board'?row.title:row.name,heading:shareHeading(kind,kind==='board'?row.title:row.name),
    category:kind==='board'?'預算教學卡':'委員會',
    ...(kind==='board'?{billNo:row.billNo}:{session:'第 11 屆第 6 會期'}),
    identity:kind==='board'?'預算教學卡（案號 '+row.billNo+'）':'第 11 屆第 6 會期委員會',
    state:'整理進度：'+(kind==='board'?({committee:'委員會審查中',consolidation:'彙整與協商',third:'三讀通過',promulgated:'總統公布'})[row.stage]:review.state),
    description:kind==='board'?'查看預算程序與結果。':'查看各筆機關、適用範圍與來源。',
    displayWarning:'這份整理不會自動更新，請開啟'+(kind==='board'?'預算詳情':'委員會詳情')+'核對後續。',
    date:date || '時間待查',warning:'這是 '+(date || '日期待查')+' 的整理，請開啟看板核對後續。',fresh:false}
}
export function shareLinks(model,origin) {
  const url=origin+model.path
  // 分享網址只使用本站 origin 與固定路徑，不帶入關注清單。
  const wrap=lines=>['國會進行式｜'+model.heading,model.state+'（'+model.date+'）',...lines,model.review.missing?model.review.missing+'，名單與原件見分享頁。':'各筆範圍與原件見分享頁。'].join('\n')
  // 分享文字限 250 字內。
  const text=model.review
    ? wrap(globalThis.CommitteeReview.fit(model.review.records,lines=>wrap(lines).length<=250))
    : '國會進行式｜'+model.heading+'\n'+model.identity+'\n'+model.state+'（'+model.date+'）\n'+model.cardNote+'\n'+model.warning
  return {url,text,
    threads:'https://www.threads.com/intent/post?'+new URLSearchParams({text,url}),
    line:'https://social-plugins.line.me/lineit/share?'+new URLSearchParams({url,text})}
}
export function sharePage(model,origin) {
  const e=escapeHTML, links=shareLinks(model,origin),image=links.url+'/image.png'
  const longTitle=Array.from(model.title).length>80
  const title=longTitle?`<span>${e(model.category)}</span>${model.billNo?`<span class="share-case-number">案號 ${e(model.billNo)}</span>`:''}`:e(model.title)
  const fullTitle=longTitle?`<details class="share-full-title"><summary>${model.kind==='committees'?'完整委員會名稱':model.kind==='board'?'完整預算名稱':'完整案名'}</summary><p>${e(model.title)}</p></details>`:''
  const scopeDescription=model.review?model.review.coverage+' '+model.review.records.map(globalThis.CommitteeReview.compact).join('；'):model.warning
  const fields=[...(longTitle?[]:[['類別',model.category],['案號',model.billNo]]),['會期',model.session]].filter(field=>field[1])
  const identity=fields.length?`<dl class="share-identity">${fields.map(([label,value])=>`<div><dt>${label}</dt><dd>${e(value)}</dd></div>`).join('')}</dl>`:''
  // 畫面合併時效與個案限制；模型、複製文字及圖卡不變。
  const genericNote=model.cardNote==='審查完畢不等於三讀通過，請核對原文。'
  const warning=model.kind==='agenda'
    ? (model.fresh?'議案欄位可能晚於實際進度。':'更新未確認。')+(genericNote?'審查完畢不等於三讀通過。請到議案詳情核對最新進度與原文。':model.cardNote)
    : (model.displayWarning || model.warning)+model.cardNote
  return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(model.title)}｜國會進行式</title>
<meta name="description" content="${e(model.state+'。'+scopeDescription)}"><link rel="canonical" href="${e(links.url)}">
<link rel="icon" href="/favicon.ico" sizes="16x16 32x32" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" sizes="any" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180" />
<meta property="og:type" content="article"><meta property="og:locale" content="zh_TW"><meta property="og:site_name" content="國會進行式"><meta property="og:title" content="${e(model.title)}"><meta property="og:description" content="${e(model.state+'（'+model.date+'）。'+scopeDescription)}"><meta property="og:url" content="${e(links.url)}"><meta property="og:image" content="${e(image)}"><meta property="og:image:secure_url" content="${e(image)}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${e(model.heading+'。'+model.state+'。'+model.date+'。'+(model.review?scopeDescription:model.warning))}"><meta name="twitter:card" content="summary_large_image"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/share.css"></head>
<body><main class="wrap share-page"><header class="share-header"><p class="kicker">國會進行式</p><p>公開分享</p><h1>${title}</h1></header><div class="actions share-entry"><a class="share-primary" href="/${model.hash}">${({agenda:'議案詳情',board:'預算詳情',committees:'委員會詳情'})[model.kind]}</a><a class="share-primary" href="#share-tools">分享</a></div>${fullTitle}${identity}<p><strong>${e(model.state)}</strong></p><p>資料日期 ${e(model.date)}。${e(warning)}</p><p>${e(model.description)}</p>${model.review?`<section aria-label="所列機關進度">${model.review.records.map(r=>`<article class="share-review"><h2>${e(r.agency)}</h2><dl><dt>進度</dt><dd>${e(r.label)}</dd>${r.talks?`<dt>黨團協商</dt><dd>${e(r.talks)}</dd>`:''}<dt>適用範圍</dt><dd>${e(r.scope)}</dd><dt>${e(r.dateLabel)}</dt><dd>${e(r.day)}</dd><dt>來源</dt><dd><a href="${e(r.url)}">${e(r.source)}</a>${r.refs.map(([label,url])=>`<br><a href="${e(url)}">${e(label)}</a>`).join('')}</dd></dl><p>${e(r.note || r.agenda)}</p></article>`).join('')}</section>`:''}<section id="share-tools" tabindex="-1" data-share-summary data-share-panel data-share-kind="${model.kind}" data-share-id="${model.id}" aria-label="分享這張卡片"></section><noscript><p>請複製瀏覽器網址分享，或<a href="${e(image)}" download>開啟 PNG 圖卡</a>。</p></noscript></main><script type="module" src="/share.js"></script></body></html>`
}
