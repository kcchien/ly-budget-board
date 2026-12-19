function localStamp(value) {
  if (!value) return '尚無紀錄'
  return new Date(value).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false,
    month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})
}
async function loadHealth() {
  const box=$('#health')
  const banner=$('#outage')
  const visible=location.hash==='#health'
  if (visible) box.innerHTML='<p role="status">正在核對更新紀錄…</p>'
  try {
    const response=await fetch('/api/health',{cache:'no-store',signal:AbortSignal.timeout(12000)})
    if (!response.ok) throw Error()
    const {current:c,issues,next,history:log,previous,retry,paused,attemptedAt}=await response.json()
    const warning=issues.length>0
    banner.innerHTML=warning?'<a href="#health">資料更新提醒 ・ '+esc(issues[0])+' →</a>':''
    if (!visible) return
    const heading=warning?'請留意資料時間':c?.verified?'線上資料已核對':'等待讀回確認'
    box.innerHTML=`<div class="line"><a href="#home">← 回首頁</a><button id="recheck">重新查詢</button></div>
      <div class="report-head ${warning?'warn':''}">${stamp(warning?'notice':'vote')}<div><h2>${heading}</h2>
        ${issues.map(x=>'<p>'+esc(x)+'</p>').join('')}
        <p>核對的是網站和來源資料是否吻合。議案內容、實際成效仍要查原文。</p></div></div>
      <div class="factors">
        <div>上次成功更新<b>${localStamp(c?.at)}</b></div>
        <div>線上核對完成<b>${localStamp(c?.verified)}</b></div>
        <div>${retry?'預計重試':'下次預定更新'}<b>${paused?'暫停':localStamp(retry||next)}</b></div>
      </div>
      <p class="note">台灣時間 ・ 每 2 分鐘檢查是否到期。最近一次執行 ${localStamp(attemptedAt)}，上一版 ${localStamp(previous)}。</p>
      ${c?`<h2>這次更新了什麼？</h2>
      <div class="areas">
        <a href="#agenda">${stamp('book')}<span>${c.total.toLocaleString()} 個案號<small>第 11 屆，無重複案號</small></span></a>
        <a href="#board">${stamp('calc')}<span>${c.budgets} 個預算案號<small>${c.committees} 個委員會排審欄位</small></span></a>
        <a href="#home">${stamp('talk')}<span>${c.meetings} 筆會議預報<small>含當天，共 7 天</small></span></a>
        <a href="#topic/rules">${stamp('notice')}<span>${c.news} / ${c.sources} 家新聞來源<small>有讀到可用標題的家數</small></span></a>
      </div>
      <h2>兩個來源的進度說法一樣嗎？</h2>
      <p>把立法院資料集 20 第 1 至 6 會期的案號，逐一對照 LYAPI。同一案號有多筆時，先看較新的會期。兩者都取自立法院，更新時間和用詞可能不同。</p>
      <div class="factors"><div>對到的案號<b>${c.compared.toLocaleString()}</b></div><div>進度文字相同<b>${(c.compared-c.annotated-c.different).toLocaleString()}</b></div><div>LYAPI 多標三讀<b>${c.annotated}</b></div><div>其他差異<b>${c.different}</b></div></div>
      <p>兩邊都寫「審查完畢」時，LYAPI 有時另加「三讀」。併案後，原提案的文字未必全數通過。其他差異也可能來自更新時間差。</p>
      <div class="actions"><button id="diff">看其他差異（${c.different}）</button><button id="extra">看多標三讀（${c.annotated}）</button></div>
      <div id="diffList" aria-live="polite"></div>`:''}
      <h2>最近的更新紀錄</h2>
      <div class="audit-log">${log.map(e=>`<div><time>${localStamp(e.at)}</time><b>${esc(e.event)}</b><span>${esc(e.detail)}</span></div>`).join('')||'尚無紀錄。'}</div>
      <p>${link('核對方法與限制',docs+'#health')}</p>`
    $('#recheck').onclick=loadHealth
    if (!c) return
    async function differences(extra) {
      const list=$('#diffList')
      const buttons=[$('#diff'),$('#extra')]
      buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',Boolean(i)===extra))
      list.textContent='正在讀取兩邊的紀錄…'
      try {
        const r=await fetch('/api/status',{signal:AbortSignal.timeout(10000)})
        if (r.headers.get('X-Snapshot')!==c.id) throw Error()
        const data=await r.json()
        if (buttons[Number(extra)].getAttribute('aria-pressed')!=='true') return
        const rows=data.check.differences.filter(x=>x.extra===extra)
        list.innerHTML=rows.map(x=>`<a class="entry" href="#agenda/${x.id}"><b>案號 ${x.id} →</b>立法院 ・ ${esc(x.status)}<br>LYAPI ・ ${esc(x.other)}</a>`).join('')||'這一類沒有差異。'
      } catch { list.textContent='無法讀到同一版本，請重新查詢。' }
    }
    $('#diff').onclick=()=>differences(false)
    $('#extra').onclick=()=>differences(true)
  } catch {
    banner.innerHTML='<a href="#health">無法確認更新時間，請查資料狀態 →</a>'
    if (visible) {
      box.innerHTML='<p>暫時查不到更新狀態。</p><button id="recheck">重新查詢</button>'
      $('#recheck').onclick=loadHealth
    }
  }
}
if (location.hash!=='#health') loadHealth()
