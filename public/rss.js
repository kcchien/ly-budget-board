// 分類名稱沿用本站委員會名單；不讀取或傳送個人的關注清單。
for (const box of document.querySelectorAll('[data-rss]')) {
  box.innerHTML=`<h2>用 RSS 追蹤進度</h2>
    <p>把訂閱網址加入你的 RSS 閱讀器，就能追蹤議案、預算與委員會審查紀錄，不需要本站帳號。</p>
    <label>訂閱範圍 <select aria-label="RSS 訂閱範圍"><option value="">全站進度</option><option value="budget">預算與刪凍相關報告</option>${window.BOARD.committees.map(c=>`<option value="${c.name}">${c.name}</option>`).join('')}</select></label>
    <div class="actions"><a data-rss-open href="/rss.xml">開啟 RSS</a><button type="button" data-rss-copy>複製訂閱連結</button></div>
    <p><input aria-label="RSS 訂閱網址" readonly value="${location.origin}/rss.xml"></p>
    <p data-rss-status role="status"></p>
    <p class="note">每案只列最新紀錄，最多 200 則，不是完整歷史。日期是來源進度日，精確到日；定時擷取不會重發。委員會分類依審查分工或最新紀錄單位，預算分類依議案類別，包含刪凍相關報告，不代表已刪凍或解凍。生活議題尚無完整分類，暫不提供議題訂閱。</p>`
  const select=box.querySelector('select'), input=box.querySelector('input'), status=box.querySelector('[data-rss-status]')
  select.addEventListener('change',()=>{
    const url=new URL('/rss.xml',location.origin)
    if (select.value) url.searchParams.set(select.value==='budget'?'kind':'committee',select.value)
    input.value=url.href
    box.querySelector('[data-rss-open]').href=url.href
    status.textContent=''
  })
  box.querySelector('[data-rss-copy]').addEventListener('click',async()=>{
    try {
      await navigator.clipboard.writeText(input.value)
      status.textContent='已複製訂閱連結，請貼到 RSS 閱讀器。'
    } catch {
      input.focus()
      input.select()
      status.textContent='無法自動複製，已選取網址，請手動複製。'
    }
  })
}
