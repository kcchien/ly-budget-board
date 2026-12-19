const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const B=window.BOARD;let MEMBERS={};
const ICONS={
building:'<path d="M4 21V8l8-5 8 5v13M2 21h20M9 21v-6h6v6M9 10h.5M14.5 10h.5"/>',
globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
factory:'<path d="M3 21V10l6 4v-4l6 4V6h6v15H3zM7 17h.5M12 17h.5M17 17h.5"/>',
calc:'<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M9 7h6M9 12h.5M12 12h.5M15 12h.5M9 16h.5M12 16h.5M15 16h.5"/>',
book:'<path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zm0 0v14"/>',
train:'<rect x="5" y="3" width="14" height="13" rx="3"/><path d="M5 11h14M9 20l-2 2M15 20l2 2M9 13.5h.5M15 13.5h.5"/>',
scale:'<path d="M12 3v18M6 21h12M12 6H5m7 0h7M5 6l-2.5 6a3.5 3.5 0 0 0 5 0L5 6zm14 0l-2.5 6a3.5 3.5 0 0 0 5 0L19 6z"/>',
heart:'<path d="M12 20.5C6 16.5 3 13.3 3 9.6 3 6.6 5.2 4.5 7.8 4.5c1.7 0 3.3.9 4.2 2.3.9-1.4 2.5-2.3 4.2-2.3 2.6 0 4.8 2.1 4.8 5.1 0 3.7-3 6.9-9 10.9z"/>'};
const check='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l6 6L20 6"/></svg>';
const dotSvg='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="#fff" stroke="none"/></svg>';
function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
/* tabs */
$$('.tab').forEach(t=>t.onclick=()=>{$$('.tab').forEach(x=>{x.classList.toggle('on',x===t);x.setAttribute('aria-current',x===t?'page':'false')});$$('[data-page]').forEach(p=>p.hidden=p.dataset.page!==t.dataset.tab);t.scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'});window.scrollTo({top:0})});
$('#fontBtn').onclick=e=>{document.body.classList.toggle('big');e.target.setAttribute('aria-pressed',document.body.classList.contains('big'))};
/* reading mode: simple (default) vs detail, remembered */
function applyMode(mode){document.body.classList.toggle('detail',mode==='detail');document.body.classList.toggle('simple',mode!=='detail');
 $$('.segmented button').forEach(b=>{const on=b.dataset.mode===mode;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
 $('#modeText').textContent=mode==='detail'?'詳細版：完整圖表、委員全名單、評鑑、來源與口徑都展開。':'簡單版：只看重點，數字與名單先收起來。';
 localStorage.setItem('lybb-mode',mode)}
$$('.segmented button').forEach(b=>b.onclick=()=>applyMode(b.dataset.mode));
applyMode(localStorage.getItem('lybb-mode')==='detail'?'detail':'simple');
$('#chartFold').onclick=e=>{const open=document.body.classList.toggle('show-charts');e.target.setAttribute('aria-expanded',open);e.target.textContent=open?'收合圖表':'想看更多數字，再展開圖表'};
/* drawer */
function openDrawer(html){$('#drawerBody').innerHTML=html;$('#drawer').hidden=false;$('#scrim').hidden=false;$('#drawerClose').focus()}
function closeDrawer(){$('#drawer').hidden=true;$('#scrim').hidden=true}
$('#drawerClose').onclick=closeDrawer;$('#scrim').onclick=closeDrawer;
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeDrawer()});
/* charts */
const WARM=['#e85d2a','#f2a03d','#d94f70','#b5651d','#e8b13a','#c97b4a','#a4161a','#8a5a33'];
function chart(el,rows,unit){const max=Math.max(...rows.map(r=>r[1]));
 el.innerHTML=rows.map((r,i)=>`<button class="bar-row" data-chart="${esc(r[0])}" data-val="${r[1].toLocaleString()}${unit}" data-desc="${esc(r[2]||'')}"><span>${esc(r[0])}</span><span class="bar-track"><span class="bar-fill" style="display:block;width:${Math.max(3,r[1]/max*100)}%;background:${r[3]||WARM[i%WARM.length]}"></span></span><b>${r[1].toLocaleString()}</b></button>`).join('')}
chart($('#chartSpend'),[['社會福利',11889,'健保、長照、津貼、普發現金等，最大宗。'],['經濟發展',7591,'產業、能源、交通建設等。'],['國防',6836,'政事別口徑；國防部主管編列6,901億。'],['教育科學文化',6134,'學校、研究、文化。'],['其他政事',6816,'一般政務、債務付息、地方補助等合計（總額扣除前四項）。']],'億元');
chart($('#chartRevenue'),[['稅課收入',35220,'所得稅、營業稅等，近九成。'],['營業盈餘及事業收入',2771,'國營事業繳庫等。'],['規費罰賠其他',980,'規費、罰款、其他收入。'],['財產收入',295,'國有財產收益等。']],'億元');
chart($('#chartLate'),[['114年度',52,'2024-11-30期限，2025-01-21三讀，逾期52天。'],['115年度',257,'2025-11-30期限，2026-08-14三讀，逾期257天，史上最晚。'],['116年度',19,'2026-11-30期限，截至12月19日尚未完成，已逾期19天且持續增加。']],'天');
chart($('#chartCut'),[['114減列',2076,'原編3兆1,325億減列2,076億。'],['114凍結',1381,'行政院事後計算口徑；另一口徑2,600多億。'],['115減列',480,'原編3兆350億減列480億。'],['115凍結',348,'凍結1,190件、348億。']],'億元');
chart($('#chartDefense'),[['國民黨提案',510,'含馬文君主提266案。','#1f4fa3'],['民進黨提案',86,'其中1案保留送協商。','#1a9e4b'],['民眾黨提案',35,'王安祥委員提案。','#19b5b0']],'案');
chart($('#chartSeats'),[['國民黨',52,'52席，未過半。','#1f4fa3'],['民進黨',51,'51席，未過半。','#1a9e4b'],['民眾黨',8,'8席，關鍵少數。','#19b5b0'],['無黨籍',2,'高金素梅、陳雪生。','#999']],'席');
document.addEventListener('click',e=>{const b=e.target.closest('[data-chart]');if(b)openDrawer(`<h2 id="drawerTitle">${esc(b.dataset.chart)}</h2><div class="nums"><div><b>${esc(b.dataset.val)}</b><span>金額／數量</span></div></div><p>${esc(b.dataset.desc)}</p><p class="note">口徑與來源見該圖下方註腳。</p>`)});
/* progress */
const STAGES=['詢答（問答）','處理提案','初審完成／待協商','審竣送院會'];
function progress(idx){return `<div class="progress" role="img" aria-label="審查階段：${STAGES[idx]}">${STAGES.map((s,i)=>`<div class="seg ${i<idx?'done':i===idx?'now':''}">${i<idx?check:i===idx?dotSvg:''}</div>`).join('')}</div><div class="seg-labels">${STAGES.map(s=>`<span>${s}</span>`).join('')}</div>`}
/* home committees */
$('#homeCommittees').innerHTML=B.committees.map(c=>`<button class="home-comm" data-committee="${c.slug}"><span class="hc-top"><span class="hc-name">${c.short}</span><span class="hc-status">${c.status}</span></span>${progress(c.stageIdx)}</button>`).join('');
/* board */
const COLS=[['committee','委員會審查中'],['consolidation','彙整與協商'],['third','三讀通過'],['promulgated','總統公布・執行中']];
function renderBoard(q=''){ $('#boardCols').innerHTML=COLS.map(([stage,label])=>{const items=B.bills.filter(b=>b.stage===stage&&(!q||b.title.includes(q)||b.type.includes(q)));
 return `<div class="col"><h3>${label} <span class="count">${items.length}案</span></h3>${items.map(b=>`<button class="bill" data-bill="${b.slug}"><b>${b.title}</b><span class="amt">${b.amount}</span><span>${b.type}${b.deadline&&!b.dates.some(d=>d[1].includes('三讀'))?'・<span class="overdue">已逾期</span>':''}</span></button>`).join('')||'<p class="note">沒有符合的預算案</p>'}</div>`}).join('')}
renderBoard();$('#billSearch').oninput=e=>renderBoard(e.target.value.trim());
function billDrawer(b){openDrawer(`<p class="kicker">${b.type}</p><h2 id="drawerTitle">${b.title}</h2>
<div class="nums"><div><b>${b.amount}</b><span>${b.note}</span></div><div><b>${b.official}</b><span>立法院官方狀態（議案編號 ${b.billNo}）</span></div></div>
<p>${b.summary}</p><h3>關鍵日期</h3><ul class="list">${b.dates.map(d=>`<li><b>${d[0]}</b> ${d[1]}</li>`).join('')}${b.deadline?`<li><b>${b.deadline}</b> 法定完成期限</li>`:''}</ul>
<p><button class="watch" data-watch="${esc(b.title)}">關注這個預算案</button></p>
<p class="note detail-only">來源：立法院開放資料平台議案提案（dataset 20）、中央社等公開報導，查證日2026-12-19。</p>`)}
/* committees */
let SCHEDULE=null;
function scheduleHtml(c){
 const sc=SCHEDULE&&SCHEDULE.committees&&SCHEDULE.committees[c.name];
 if(!sc||(!sc.last&&!sc.next))return `<p><b>最近排審：</b>${c.recent}</p><p><b>下一步：</b>${c.next}</p>`;
 const fmt=x=>x?`${x.date} ${esc(x.summary)}`:esc(c.recent)+'（人工查證）';
 const upd=SCHEDULE.updatedAt?new Date(SCHEDULE.updatedAt).toLocaleDateString('zh-TW',{timeZone:'Asia/Taipei'}):'';
 return `<p><b>最近排審：</b>${fmt(sc.last)}</p><p><b>下一次排審：</b>${sc.next?fmt(sc.next):'官方會議資料尚無未來排審（待查）'}</p><p class="note">排審資料每日自動更新（立法院開放資料 dataset 46＋42，更新：${upd}）；審查結果仍以人工查證為準。</p>`;
}
function partyBar(ms){const c={};ms.forEach(m=>c[m.party]=(c[m.party]||0)+1);
 return `<div class="partybar" role="img" aria-label="黨派組成：${Object.entries(c).map(([p,n])=>p+n+'人').join('、')}">${Object.entries(c).map(([p,n])=>`<span class="p-${p}" style="width:${n/ms.length*100}%"></span>`).join('')}</div><p class="note">${Object.entries(c).map(([p,n])=>`<span class="dot p-${p}"></span>${p} ${n}人`).join('　')}</p>`}
function ccwBadge(name){if(B.ccw.excellent.includes(name))return '<span class="badge ccw">公督盟優秀</span>';if(B.ccw.watch.includes(name))return '<span class="badge watchb">公督盟待觀察</span>';return ''}
function renderCommittees(){ $('#committeeList').innerHTML=B.committees.map(c=>{const ms=MEMBERS[c.slug]||[];
 return `<article class="card committee" id="c-${c.slug}">
 <div class="c-head"><span class="c-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[c.icon]}</svg></span><h3>${c.name}</h3></div>
 <p class="status">${c.status}</p>${progress(c.stageIdx)}
 <div class="conveners"><span class="lab">召委</span>${c.conveners.map(v=>`<span><span class="dot p-${v[1]}"></span><b>${v[0]}</b><br><span class="note">${v[1]}</span></span>`).join('')}</div>
 <p>${c.money}</p><div class="detail-only">${partyBar(ms)}</div><p class="simple-only note">委員共 ${ms.length} 人，全名單與黨派組成在詳細版。點下方按鈕看進度細節。</p>
 <p class="note detail-only">委員共 ${ms.length} 人，點名字看細節。公督盟分布：優秀 ${ms.filter(m=>B.ccw.excellent.includes(m.name)).length} 人、待觀察 ${ms.filter(m=>B.ccw.watch.includes(m.name)).length} 人（${B.ccw.session}民間評鑑）。</p>
 <div class="members detail-only">${ms.map(m=>`<button class="member" data-member="${m.name}" data-c="${c.slug}"><span class="dot p-${m.party}"></span>${m.name}${ccwBadge(m.name)}</button>`).join('')}</div>
 <div class="detail-only"><h4>目前進度</h4><ul class="list">${c.progress.map(p=>`<li>${p}</li>`).join('')}</ul>
 ${scheduleHtml(c)}<p><b>主管機關：</b>${c.agencies.join('、')}</p></div>
 <p><button data-committee="${c.slug}">看委員會細節</button> <button class="watch" data-watch="${c.name}">關注</button></p></article>`}).join('')}
function committeeDrawer(c){const ms=MEMBERS[c.slug]||[];openDrawer(`<div class="c-head"><span class="c-icon"><svg viewBox="0 0 24 24">${ICONS[c.icon]}</svg></span><h2 id="drawerTitle">${c.name}</h2></div>
<p class="status">${c.status}</p>${progress(c.stageIdx)}
<div class="conveners"><span class="lab">召委</span>${c.conveners.map(v=>`<span><span class="dot p-${v[1]}"></span><b>${v[0]}</b>（${v[1]}）</span>`).join('')}</div>
<p>${c.money}</p><div class="detail-only"><h3>目前進度</h3><ul class="list">${c.progress.map(p=>`<li>${p}</li>`).join('')}</ul>
${scheduleHtml(c)}<p><b>主管機關：</b>${c.agencies.join('、')}</p></div><p class="simple-only note">進度條列、主管機關與全體委員名單在詳細版。</p><div class="detail-only"><h3>全體委員（${ms.length}人）</h3>${partyBar(ms)}<div class="members">${ms.map(m=>`<button class="member" data-member="${m.name}" data-c="${c.slug}"><span class="dot p-${m.party}"></span>${m.name}${ccwBadge(m.name)}</button>`).join('')}</div></div>
<p><button class="watch" data-watch="${c.name}">關注這個委員會</button></p>
<p class="note detail-only">名單來源：立法院議事系統委員會名單（第11屆第6會期）；進度來源：中央社、自由時報等公開報導與IVOD會議預報，查證日2026-12-19。</p>`)}
function memberDrawer(name,slug){const c=B.committees.find(x=>x.slug===slug);const m=(MEMBERS[slug]||[]).find(x=>x.name===name);if(!m)return;
 const conv=c.conveners.some(v=>v[0]===name);
 openDrawer(`<h2 id="drawerTitle"><span class="dot p-${m.party}"></span>${name}${ccwBadge(name)}</h2>
 <ul class="list"><li><b>黨派：</b>${m.party}</li><li><b>委員會：</b>${c.name}</li><li><b>是否召委：</b>${conv?'是，本會期召集委員':'否'}</li>
 <li><b>民間評鑑：</b>${B.ccw.excellent.includes(name)?'公督盟'+B.ccw.session+'優秀立委':B.ccw.watch.includes(name)?'公督盟'+B.ccw.session+'待觀察':'未列入優秀／待觀察名單'}（民間團體評鑑，非官方結論）</li></ul>
 <p class="note">個人資訊揭露情形查無公開彙整資料，標待查。名單來源：立法院議事系統。</p>`)}
document.addEventListener('click',e=>{
 const bb=e.target.closest('[data-bill]');if(bb)billDrawer(B.bills.find(b=>b.slug===bb.dataset.bill));
 const cc=e.target.closest('[data-committee]');if(cc)committeeDrawer(B.committees.find(c=>c.slug===cc.dataset.committee));
 const mm=e.target.closest('[data-member]');if(mm)memberDrawer(mm.dataset.member,mm.dataset.c);
 const w=e.target.closest('[data-watch]');if(w)toggleWatch(w.dataset.watch,w);
});
$('#hotCard').addEventListener('click',e=>{if(!e.target.closest('[data-watch]'))committeeDrawer(B.committees[1])});
/* search + filter */
let partyFilter='';
$$('.filters button').forEach(b=>b.onclick=()=>{partyFilter=b.dataset.party;$$('.filters button').forEach(x=>x.classList.toggle('on',x===b));applyMemberFilter()});
$('#memberSearch').oninput=applyMemberFilter;
function applyMemberFilter(){const q=$('#memberSearch').value.trim();let shown=0;
 $$('#committeeList .member').forEach(btn=>{const m=Object.values(MEMBERS).flat().find(x=>x.name===btn.dataset.member);
  const ok=(!q||btn.dataset.member.includes(q))&&(!partyFilter||(m&&m.party===partyFilter));
  btn.style.display=ok?'':'none';if(ok)shown++});
 $('#memberResult').textContent=(q||partyFilter)?`找到 ${shown} 位委員`:'';
 $$('#committeeList .committee').forEach(card=>{const any=[...card.querySelectorAll('.member')].some(b=>b.style.display!=='none');card.style.display=any?'':'none'})}
/* ccw */
$('#ccwBox').innerHTML=`<p><b>${B.ccw.session}</b>：優秀立委30名、待觀察4名（柯建銘、謝龍介、林德福、丁學忠），優秀黨團幹部從缺。</p><p>${B.ccw.excellentNote}</p><p>${B.ccw.stats}</p><p class="note">這是公民監督國會聯盟的民間評鑑（含質化指標與資訊揭露門檻），與官方事實分開呈現，公布有時間差。來源：公督盟記者會公開報導（2026-10-07）。</p>`;
/* classroom */
const CLASS=[
['預算的一生','行政院編列 → 送立法院 → 一讀付委（交委員會）→ 8組分工審查 → 財政委員會彙整 → 朝野協商 → 院會二讀、三讀 → 總統公布 → 執行 → 審計部查決算。就像家庭預算：先寫計畫、全家討論、定案後照著花、年底對帳。'],
['錢去哪了？','116年度歲出3兆9,266億：社會福利30.3%最大，經濟發展19.3%、國防17.4%、教育科學文化15.6%。很多是法律規定的義務支出（年金、健保撥補、地方補助），能自由刪減的空間比想像中小。'],
['刪減、凍結、主決議差在哪？','刪減：錢直接拿掉。凍結：錢鎖在抽屜，機關報告後才能解凍動支。主決議：立法院的正式要求。附帶決議／建請：建議性質，拘束力較弱。統刪：不逐項、整體砍一個額度。'],
['名詞小字典','付委：交給委員會審查。出委員會（出委）：委員會這關審完送下一關，是口語簡稱，不代表通過。審竣：審查完畢。保留：談不攏，先留著送協商。詢答：立委問、官員答。召委：召集委員，負責排審。'],
['誰負責什麼？','行政院與主計總處編預算；召委排審；黨團協商談保留案；立法院長召集協商；院會表決；總統公布；審計部事後查帳。預算案由行政院提出，沒有黨派；負責的是審查端的召委與黨團。'],
['逾期會怎樣？','預算法規定總預算應於年度開始前一個月完成審議。沒審完，新年度只能先動支延續性經費，新計畫與新增項目卡住，普發現金這類新政策要另外通過先予動支決議才能先發。'],
['常見迷思','迷思一：凍結等於刪掉——不對，報告後可解凍。迷思二：提案刪很多等於真的刪很多——要看初審與三讀結果。迷思三：預算沒過政府就停擺——延續性經費可先動支，但新計畫受影響。'],
['查證工具箱','立法院開放資料平台 data.ly.gov.tw（議案狀態）、議案關係文書 ppg.ly.gov.tw、IVOD議事轉播與會議預報、立法院公報、預算中心評估報告、主計總處預算書。看到數字，先問口徑與階段。'],
['情境題：你是召委','國防部一筆武器維護費，資料不完整但攸關戰備。你會刪減、凍結還是放行？參考答案：常見做法是凍結一部分，要求國防部提出維護計畫報告後解凍——既把關又不直接砍掉戰備經費。這就是凍結存在的理由。']];
$('#classGrid').innerHTML=CLASS.map((c,i)=>`<div class="card${[0,2,3].includes(i)?'':' detail-only'}"><h3>${c[0]}</h3><p>${c[1]}</p></div>`).join('')+'<div class="card simple-only"><h3>還有更多</h3><p>錢去哪了、誰負責什麼、逾期會怎樣、常見迷思、查證工具箱、情境題，切到詳細版看。</p></div>';
/* participation */
const ACT=[
['審查中・最有效','直接找立委陳情','找選區立委、審該預算的委員會委員與召委、或各黨團，透過服務處、電話、信箱、社群陳情。範例寫法：「116年度國防部某筆經費編列X億元，我認為問題在……，希望委員在審查時要求……」。具體金額加理由，比泛泛反對有用。'],
['正式管道','向立法院請願','依請願法檢具請願書，委員會負責審查人民請願書。但請願不具拘束力，多函轉相關機關參考，比較像留下正式紀錄。'],
['表達意見','公聽會與旁聽','委員會審查得舉行公聽會，發言多由邀請，可向召委推薦人選或提交書面意見。院會有民眾旁聽席可申請；平常可用IVOD盯排審現場。'],
['行政端','公共政策網路參與平臺','提議60天內5,000份附議成案，權責機關必須公開回應。範圍限行政院所屬機關，管不到立法院；適合要求部會說明或調整計畫。'],
['違法失職','監察院與審計部','公務員違法失職向監察院陳情；預算執行與決算問題向審計部反映。'],
['長期監督','公民評鑑與選舉','公民監督國會聯盟做立委評鑑，民眾可參與公民評鑑質詢影片。最後手段是選舉與罷免；預算事項不在公投範圍內。']];
$('#actGrid').innerHTML=ACT.map(a=>`<div class="card"><p class="kicker">${a[0]}</p><h3>${a[1]}</h3><p>${a[2]}</p></div>`).join('');
/* subscriptions via Pages Functions + KV */
let clientId=localStorage.getItem('lybb-id');if(!clientId){clientId=crypto.randomUUID();localStorage.setItem('lybb-id',clientId)}
let mySubs=[];
async function loadSubs(){try{const r=await fetch('/api/subscribe?id='+clientId);const d=await r.json();mySubs=d.items||[]}catch(e){mySubs=JSON.parse(localStorage.getItem('lybb-subs')||'[]')}renderSubs()}
function renderSubs(){$('#myWatch').innerHTML=mySubs.length?mySubs.map(s=>`<li>${esc(s)} <button data-watch="${esc(s)}">取消關注</button></li>`).join(''):'<li>還沒有關注項目，在卡片上按「關注」加入。</li>'}
async function toggleWatch(item,btn){const has=mySubs.includes(item);mySubs=has?mySubs.filter(x=>x!==item):[...mySubs,item];
 localStorage.setItem('lybb-subs',JSON.stringify(mySubs));renderSubs();
 try{const r=await fetch('/api/subscribe',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:clientId,items:mySubs})});
  const d=await r.json();if(btn)btn.textContent=d.ok?(has?'已取消關注':'已關注，存到伺服器'):'已存在本機';}
 catch(e){if(btn)btn.textContent='已存在本機（伺服器未連線）'}}
/* official status */
async function loadStatus(){try{const r=await fetch('/api/status');const d=await r.json();
 if(d&&d.schedule){SCHEDULE=d.schedule;renderCommittees()}
 if(d&&d.updatedAt)$('#updateNote').textContent=`官方議案狀態最後更新：${new Date(d.updatedAt).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'})}（每日自動抓立法院開放資料 dataset 20 議案狀態與 dataset 46＋42 委員會排審；抓取失敗時保留舊資料）。內容查證基準日：2026年12月19日。`;
 else $('#updateNote').textContent='官方狀態自動更新尚未首次執行；內容查證基準日：2026年12月19日。';
}catch(e){}}
fetch('/members.json').then(r=>r.json()).then(m=>{MEMBERS=m;renderCommittees()}).catch(()=>renderCommittees());
loadSubs();loadStatus();
