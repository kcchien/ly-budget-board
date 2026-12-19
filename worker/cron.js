// 每日抓立法院開放資料：
// dataset 20 議案提案（官方狀態）、dataset 46 委員會審議之議案、
// dataset 42 會議資訊（委員會排審日期與議程，補 dataset 46 無委員會/日期欄位）。
// 失敗時不覆寫舊資料，只記錄 attemptedAt。
const BILLS=['301110233820000','301110158310000','301110233830000','301110065670000','301110155750000','301110043590000','301110160280000','301110156750000','301110173820000','301110216360000'];
const COMMITTEES=['內政委員會','外交及國防委員會','經濟委員會','財政委員會','教育及文化委員會','交通委員會','司法及法制委員會','社會福利及衛生環境委員會'];
async function fetchJson(url){
 const r=await fetch(url,{headers:{'user-agent':'ly-budget-board'}});
 if(!r.ok)throw new Error('LY API '+r.status+' '+url.split('?')[0]);
 return r.json();
}
async function refreshStatus(env){
 const prevRaw=await env.SUBS.get('official-status');
 const prev=prevRaw?JSON.parse(prevRaw):{};
 try{
  const items={};
  for(const session of ['06','05','04','03','02','01']){
   if(Object.keys(items).length>=BILLS.length)break;
   const data=await fetchJson(`https://data.ly.gov.tw/odw/ID20Action.action?term=11&sessionPeriod=${session}&sessionTimes=&meetingTimes=&billName=&billOrg=&billProposer=&billCosignatory=&fileType=json`);
   for(const row of (data.dataList||[])){
    if(BILLS.includes(row.billNo)&&!items[row.billNo])items[row.billNo]=row.billStatus;
   }
  }
  for(const no of BILLS)if(!items[no])items[no]='未查得（待查）';
  const out={ok:true,updatedAt:new Date().toISOString(),attemptedAt:new Date().toISOString(),items,source:'data.ly.gov.tw dataset 20'};
  await env.SUBS.put('official-status',JSON.stringify(out));return out;
 }catch(e){
  const out={...prev,ok:false,attemptedAt:new Date().toISOString(),error:String(e)};
  await env.SUBS.put('official-status',JSON.stringify(out));return out;
 }
}
function rocToIso(desc){
 const m=String(desc||'').match(/^(\d{3})\/(\d{2})\/(\d{2})/);
 if(!m)return null;
 return `${Number(m[1])+1911}-${m[2]}-${m[3]}`;
}
function summarize(content){
 const text=String(content||'').replace(/\s+/g,' ');
 const parts=text.split(/[。；]/).filter(p=>p.includes('116年度')&&p.includes('總預算'));
 const s=(parts[0]||text).replace(/^[一二三四五六七八九十]+、/,'').trim();
 return s.length>72?s.slice(0,72)+'…':s;
}
async function refreshSchedule(env){
 const prevRaw=await env.SUBS.get('committee-schedule');
 const prev=prevRaw?JSON.parse(prevRaw):{};
 try{
  // dataset 46：委員會審議之議案（欄位僅 term/sessionPeriod/meetingNo/billNo/billName/docUrl，
  // 無委員會與會議日期，總預算案本身亦不在列；記錄其涵蓋情形供站上標示口徑）
  const d46=await fetchJson('https://data.ly.gov.tw/odw/ID46Action.action?term=11&sessionPeriod=06&sessionTimes=&meetingTimes=&fileType=json');
  const rows46=d46.dataList||[];
  const budget46=rows46.filter(r=>String(r.billName||'').includes('116年度中央政府總預算'));
  const meetingDates=rows46.map(r=>String(r.meetingNo||'').slice(0,8)).filter(x=>/^\d{8}$/.test(x)).sort();
  // dataset 42：會議資訊（含委員會、會議日期區間、議程），用來對應各委員會排審
  const d42=await fetchJson('https://data.ly.gov.tw/odw/ID42Action.action?term=11&sessionPeriod=06&sessionTimes=&meetingTimes=&coChairman=&attendLegislator=&fileType=json');
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei'}).format(new Date());
  const committees={};
  for(const name of COMMITTEES){
   const hits=(d42.dataList||[])
    .filter(r=>r.meetingUnit===name&&String((r.meetingContent||'')+(r.meetingContent2||'')).includes('116年度')&&String((r.meetingContent||'')+(r.meetingContent2||'')).includes('總預算'))
    .map(r=>({date:rocToIso(r.meetingDateDesc),summary:summarize((r.meetingContent||'')+(r.meetingContent2||''))}))
    .filter(x=>x.date)
    .sort((a,b)=>a.date<b.date?-1:1);
   const past=hits.filter(x=>x.date<=today);
   const future=hits.filter(x=>x.date>today);
   committees[name]={last:past[past.length-1]||null,next:future[0]||null,count:hits.length};
  }
  const out={ok:true,updatedAt:new Date().toISOString(),attemptedAt:new Date().toISOString(),
   source:'data.ly.gov.tw dataset 46＋42',
   dataset46:{rows:rows46.length,budgetRelated:budget46.length,
    latestMeetingDate:meetingDates.length?meetingDates[meetingDates.length-1].replace(/(\d{4})(\d{2})(\d{2})/,'$1-$2-$3'):null,
    note:'dataset 46 無委員會與會議日期欄位，總預算案本身不在列；排審日期取自 dataset 42 會議資訊'},
   committees};
  await env.SUBS.put('committee-schedule',JSON.stringify(out));return out;
 }catch(e){
  const out={...prev,ok:false,attemptedAt:new Date().toISOString(),error:String(e)};
  await env.SUBS.put('committee-schedule',JSON.stringify(out));return out;
 }
}
async function refresh(env){
 const [status,schedule]=await Promise.all([refreshStatus(env),refreshSchedule(env)]);
 return {status,schedule};
}
export default{
 async scheduled(event,env,ctx){ctx.waitUntil(refresh(env))},
 async fetch(request,env){const u=new URL(request.url);
  if(u.pathname==='/refresh')return Response.json(await refresh(env));
  return new Response('ly-budget-board cron worker',{headers:{'content-type':'text/plain'}});}
};
