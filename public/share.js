const safeTarget=(kind,id)=>['agenda','board','committees'].includes(kind) && (kind==='agenda'?/^\d{15}$/:/^[a-z0-9]+(?:-[a-z0-9]+)*$/).test(id)
const html=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export async function mountShare(panel) {
  if (panel.dataset.mounted) return
  panel.dataset.mounted='1'
  const {shareKind:kind,shareId:id}=panel.dataset
  if(!safeTarget(kind,id)) return
  const path='/share/'+kind+'/'+id
  panel.classList.add('share-tools')
  panel.innerHTML='<p role="status">正在讀取公開分享資料…</p>'
  try {
    const response=await fetch(path+'/data.json',{credentials:'omit',signal:AbortSignal.timeout(15000)})
    if(!response.ok) throw Error('無法讀取')
    const model=await response.json()
    if(!panel.isConnected) return
    const image=path+'/image.png',e=html
    panel.innerHTML=`<h2>分享</h2>${panel.hasAttribute('data-share-summary')?'':`<p>${e(model.state)}（${e(model.date)}）<br>${e(model.displayWarning || model.warning)}</p>`}<img src="${image}" alt="${e(model.heading+'。'+model.state+'。資料日期 '+model.date)}" width="1200" height="630"><div class="actions"><button data-native>用裝置分享連結</button><a href="${e(model.threads)}" target="_blank" rel="noopener noreferrer" aria-label="分享到 Threads（另開分頁）">分享到 Threads<svg class=action-icon viewBox=0,0,24,24 aria-hidden=true focusable=false><path d=M14,3H21V10M21,3L10,14M10,3H3V21H21V14 /></svg></a><a href="${e(model.line)}" target="_blank" rel="noopener noreferrer" aria-label="分享到 LINE（另開分頁）">分享到 LINE<svg class=action-icon viewBox=0,0,24,24 aria-hidden=true focusable=false><path d=M14,3H21V10M21,3L10,14M10,3H3V21H21V14 /></svg></a><button data-copy>複製分享頁連結</button><button data-copy-text>複製摘要與連結</button><a href="${image}" download="國會進行式-${id}.png">下載 PNG 圖卡</a><button data-image-share hidden>用裝置分享圖卡</button></div><p class="note">平台會另開分享畫面，由你確認送出。平台預覽與快取由對方控制；圖卡下載後不會自動更新。</p><label>分享頁連結<textarea readonly rows="3" aria-label="分享頁連結">${e(model.url)}</textarea></label><p class="share-feedback" role="status"></p>`
    const feedback=panel.querySelector('[role="status"]'),native=panel.querySelector('[data-native]')
    const report=text=>{feedback.textContent=text}
    const shareText=model.text+'\n'+model.url
    panel.querySelector('textarea').onclick=e=>e.target.select()
    const copy=async (value,label)=>{
      try {await navigator.clipboard.writeText(value);report('已複製'+label+'。')}
      catch {report('無法自動複製，請選取下方內容手動複製。');const input=panel.querySelector('textarea');input.value=value;input.focus();input.select()}
    }
    panel.querySelector('[data-copy]').onclick=()=>copy(model.url,'分享頁連結')
    panel.querySelector('[data-copy-text]').onclick=()=>copy(shareText,'摘要與連結')
    native.onclick=async()=>{
      if(!navigator.share) {report('這個瀏覽器沒有原生分享，請用平台連結、複製或下載。');return}
      try {await navigator.share({title:model.heading,text:model.text,url:model.url});report('已交給裝置分享。')}
      catch(error) {report(error.name==='AbortError'?'已取消分享。':'原生分享無法開啟，請用複製或下載。')}
    }
    // 在點擊之前完成檔案準備，保留手機分享 API 所需的使用者啟動。
    if(navigator.share && navigator.canShare) {
      fetch(image,{credentials:'omit'}).then(async r=>{
        if(!r.ok) return
        const file=new File([await r.blob()],'國會進行式-'+id+'.png',{type:'image/png'})
        if(!panel.isConnected || !navigator.canShare({files:[file]})) return
        const button=panel.querySelector('[data-image-share]');button.hidden=false
        button.onclick=async()=>{
          try {await navigator.share({files:[file],title:model.heading,text:shareText});report('已交給裝置分享圖卡。')}
          catch(error) {report(error.name==='AbortError'?'已取消分享。':'無法分享圖卡，請下載 PNG 後附圖。')}
        }
      }).catch(()=>{})
    }
    panel.querySelector('img').onerror=()=>report('圖卡暫時無法載入，仍可分享連結或稍後重試下載。')
  } catch {
    if(!panel.isConnected) return
    panel.innerHTML=`<p role="status">公開分享資料暫時無法讀取，請稍後重試。</p><button data-retry>重試分享</button><p><a href="${path}">開啟公開分享頁</a></p>`
    panel.querySelector('[data-retry]').onclick=()=>{delete panel.dataset.mounted;mountShare(panel)}
  }
}
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-share-kind][data-share-id]:not([data-share-panel])')
  if(!button) return
  let panel=button.nextElementSibling
  if(!panel?.matches('[data-share-panel]')) {
    panel=document.createElement('section');panel.dataset.sharePanel='';panel.dataset.shareKind=button.dataset.shareKind;panel.dataset.shareId=button.dataset.shareId
    button.after(panel)
  }
  panel.hidden=false;button.setAttribute('aria-expanded','true');mountShare(panel)
})
document.querySelectorAll('[data-share-panel]').forEach(mountShare)
