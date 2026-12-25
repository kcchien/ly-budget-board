$('#closeDataGuide').onclick=()=>{
  const guide=$('#dataGuide')
  guide.open=false
  guide.querySelector('summary').focus()
}

function localStamp(value,full=false) {
  const date=new Date(value)
  if (value==null || !Number.isFinite(date.getTime())) return '尚無紀錄'
  const formatted=date.toLocaleString('sv-SE',{timeZone:'Asia/Taipei',hourCycle:'h23',
    year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).replaceAll('-','/')
  return full ? formatted : formatted.slice(5)
}

let published, healthUnavailable=false
function showUpdateTime() {
  const page=location.hash.split('/')[0] || '#home'
  $('#freshness').hidden=page==='#health'
  $('#outage').hidden=page==='#health'
  const source=page==='#agenda'?agenda:['#home','#topic'].includes(page)?brief:
    ['#committees','#board'].includes(page)?official:null
  const stamp=source?.at || source?.updatedAt
  const cached=source?.stale || source?.ok===false || Date.parse(stamp)<Date.parse(published)
  const label=source?.backup?'備份資料':cached?'沿用舊資料':stamp && !published?'本頁資料':'議事資料更新'
  const value=stamp || published
  const target=$('#updateTime')
  if (value && Number.isFinite(Date.parse(value))) {
    target.innerHTML=`<span>${label}</span> <time datetime="${new Date(value).toISOString()}">${localStamp(value,true)}</time> <span class="time-zone">台灣時間</span>`
  } else target.textContent=healthUnavailable?'議事資料更新時間未確認':'查詢議事資料更新時間…'
}

// 同一分頁往返首頁和更新紀錄時，合併進行中的請求並短暫沿用結果。
let healthRequest, healthUntil=0, comparison
function readHealth() {
  if (Date.now()>=healthUntil) {
    healthUntil=Date.now()+60000
    comparison=null
    healthRequest=fetch('/api/health',{cache:'no-store',signal:AbortSignal.timeout(12000)})
      .then(r=>{
        if (!r.ok) throw Error()
        return r.json()
      })
  }
  return healthRequest
}

// 紀錄由新到舊。遇到再次核對成功才算恢復，重試和發布都不單獨算一次事故。
function lastRecovery(log) {
  let from, to
  for (const entry of log) {
    if (entry.event==='讀回相符') {
      if (from) break
      to=localStamp(entry.at)
    }
    if (entry.event==='異常') from=localStamp(entry.at)
  }
  if (!from || !to) return ''
  return from+' 至 '+(from.slice(0,5)===to.slice(0,5)?to.slice(6):to)
}

async function loadHealth() {
  const box=$('#health')
  const banner=$('#outage')
  const visible=location.hash==='#health'
  if (visible) box.innerHTML='<p role="status">正在核對更新紀錄…</p>'
  try {
    const {current:c,issues,notices=[],next,history:log=[],retry}=await readHealth()
    published=c?.at
    healthUnavailable=!published
    showUpdateTime()
    const warning=issues.length>0
    banner.innerHTML=warning?'<a href="#health">資料更新提醒，'+esc(issues[0])+'</a>':''
    if (!visible) return
    const heading=!c?'暫無可用資料':warning?'請留意更新狀況':c.verified?'資料已更新並完成核對':'資料已更新，正在核對'
    const recovery=!warning && c?.verified && lastRecovery(log)
    box.innerHTML=`<div class="report-head ${warning || !c?'warn':''}">
      ${stamp(warning || !c?'notice':c.verified?'shield':'talk')}
      <div><h2>${heading}</h2>
        ${issues.map(x=>'<p>'+esc(x)+'</p>').join('')}
        ${c?`<div class="health-times"><span>上次成功更新 <b>${localStamp(c.at,true)}</b></span>
          <span>${retry?'預計重試':'下次預定更新'} <b>${localStamp(retry||next)}</b></span><small>台灣時間</small></div>`:''}
      </div></div>
      ${recovery?`<p class="recovery"><b>最近一次異常已恢復</b><span>${recovery}</span></p>`:''}
      ${notices.length?`<section><h2>這次有 ${notices.length} 筆要留意</h2><p>其他資料照常更新。點案號可以查立法院原案。</p>
        ${notices.map(x=>'<p class="entry">'+esc(x).replace(/\b\d{15}\b/g,id=>link(id,'https://ppg.ly.gov.tw/ppg/bills/'+id+'/details'))+'</p>').join('')}</section>`:''}
      ${c?`<h2>本站收錄了什麼？</h2>
      <div class="areas">
        <a href="#agenda">${stamp('book')}<span>${c.total.toLocaleString()} 個案號<small>第 11 屆立法院</small></span></a>
        <a href="#board">${stamp('calc')}<span>${c.budgets} 個預算案號<small>${c.meetingKeys ? c.committees+' 組有預算排審' : '涵蓋 '+c.committees+' 個委員會'}</small></span></a>
        <a href="#home">${stamp('talk')}<span>${c.meetings} 筆會議預報<small>含更新當天共 7 天</small></span></a>
        <a href="#topic/rules">${stamp('notice')}<span>${c.news} / ${c.sources} 家新聞來源<small>有取得新聞標題</small></span></a>
      </div>
      <p class="note">核對的是網站資料有沒有完整上線。想確認議案是否通過，請查院會議事錄。</p>
      <details id="comparison"><summary>比對兩個來源的議案進度</summary>
      <p>把立法院資料集 20 第 1 至 6 會期的案號，逐一對照 LYAPI。同一案號有多筆時，先看較新的會期。兩者都取自立法院，更新時間和用詞可能不同。</p>
      <div class="factors"><div>對到的案號<b>${c.compared.toLocaleString()}</b></div><div>進度文字相同<b>${(c.compared-c.annotated-c.different).toLocaleString()}</b></div><div>LYAPI 多標三讀<b>${c.annotated}</b></div><div>其他差異<b>${c.different}</b></div></div>
      <p>兩邊都寫「審查完畢」時，LYAPI 有時另加「三讀」。併案後，原提案的文字未必全數通過。其他差異也可能來自更新時間差。</p>
      <div class="actions"><button id="diff">看其他差異（${c.different}）</button><button id="extra">看多標三讀（${c.annotated}）</button></div>
      <div id="diffList" aria-live="polite"></div></details>`:''}
      <details><summary>查看最近的更新紀錄（${log.length} 筆）</summary>
      <p>最多保留最近 24 筆。「讀回相符」代表網站上的資料與發布版本一致。</p>
      <div class="audit-log">${log.map(e=>`<div><time>${localStamp(e.at)}</time><b>${esc(e.event)}</b><span>${esc(e.detail)}</span></div>`).join('')||'尚無紀錄。'}</div></details>
      <div class="line"><a href="#home"><svg class=action-icon viewBox=0,0,24,24 aria-hidden=true focusable=false><path d=M18,12H6l6,-6M6,12l6,6 /></svg> 回首頁</a>${link('核對方法與限制',docs+'#health')}</div>`
    if (!c) return
    async function differences(extra,page=0) {
      const list=$('#diffList')
      const buttons=[$('#diff'),$('#extra')]
      buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',Boolean(i)===extra))
      list.tabIndex=0
      list.textContent='正在讀取兩邊的紀錄…'
      try {
        comparison ??= fetch('/api/status',{signal:AbortSignal.timeout(10000)}).then(r=>{
          if (!r.ok || r.headers.get('X-Snapshot')!==c.id) throw Error()
          return r.json()
        })
        const data=await comparison
        if (buttons[Number(extra)].getAttribute('aria-pressed')!=='true') return
        const rows=data.check.differences.filter(x=>x.extra===extra)
        const size=10
        function show(n,focus) {
          const from=n*size
          list.innerHTML=rows.slice(from,from+size).map(x=>`<div class="entry">${issueLink(x.id,x.title||'查閱原案')}<small>案號 ${x.id}</small><span>立法院，${esc(x.status)}</span>LYAPI，${esc(x.other)}</div>`).join('')||'這一類沒有差異。'
          if (rows.length>size) {
            list.insertAdjacentHTML('beforeend',`<div class="line"><button id="prevDiff" ${n===0?'disabled':''}>上一頁</button>第 ${n+1} / ${Math.ceil(rows.length/size)} 頁<button id="nextDiff" ${from+size>=rows.length?'disabled':''}>下一頁</button></div>`)
            $('#prevDiff').onclick=()=>show(n-1,true)
            $('#nextDiff').onclick=()=>show(n+1,true)
          }
          list.onclick=e=>{
            const a=e.target.closest('a')
            if (a) history.replaceState({extra,page:n,focus:a.hash,top:scrollY},'')
          }
          const waiting=document.activeElement===list
          list.tabIndex=-1
          if (focus || waiting) list.querySelector('a')?.focus()
          else if (history.state?.focus) restoreFront(box)
        }
        show(page*size<rows.length?page:0,false)
      } catch { list.textContent='無法讀到同一版本，請一分鐘後再回來。' }
    }
    $('#diff').onclick=()=>{history.replaceState(null,'');differences(false)}
    $('#extra').onclick=()=>{history.replaceState(null,'');differences(true)}
    if (history.state?.focus && location.hash==='#health') {
      $('#comparison').open=true
      differences(history.state.extra,history.state.page)
    }
  } catch {
    published=null
    healthUnavailable=true
    showUpdateTime()
    banner.innerHTML='<a href="#health">無法確認更新時間，請查資料狀態</a>'
    if (visible) {
      box.innerHTML='<p>暫時查不到更新狀態，請一分鐘後再回來。</p><a href="#home"><svg class=action-icon viewBox=0,0,24,24 aria-hidden=true focusable=false><path d=M18,12H6l6,-6M6,12l6,6 /></svg> 回首頁</a>'
    }
  }
}
if (location.hash!=='#health') loadHealth()
