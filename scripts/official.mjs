const BILLS=['301110233820000','301110158310000','301110233830000','301110065670000','301110155750000','301110043590000','301110160280000','301110156750000','301110173820000','301110216360000'];
const COMMITTEES=['內政委員會','外交及國防委員會','經濟委員會','財政委員會','教育及文化委員會','交通委員會','司法及法制委員會','社會福利及衛生環境委員會'];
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

async function rows(id,session,request) {
  const q = new URLSearchParams({term:11,sessionPeriod:session,sessionTimes:'',meetingTimes:''})
  if (id===20) for (const field of ['billName','billOrg','billProposer','billCosignatory']) q.set(field,'')
  if (id===42) for (const field of ['coChairman','attendLegislator']) q.set(field,'')
  q.set('fileType','json')
  const r = await request('https://data.ly.gov.tw/odw/ID'+id+'Action.action?'+q,{signal:AbortSignal.timeout(18000)})
  if (!r.ok) throw Error('資料集 '+id+' 無法讀取')
  const {dataList:list} = await r.json()
  if (!Array.isArray(list) || !list.length || list.some(x=>x.term!=='11'||x.sessionPeriod!==session ||
    (id===42 ? !x.meetingUnit || !rocToIso(x.meetingDateDesc) :
      !/^\d{15}$/.test(x.billNo) || !x.billName || (id===20 && !x.billStatus?.trim()))))
    throw Error('資料集 '+id+' 第 '+session+' 會期缺資料或格式有誤')
  return list
}

export async function officialReport(agenda,now=new Date(),request=fetch) {
  const official = new Map()
  const sizes = {}
  for (const n of ['06','05','04','03','02','01']) {
    const list = await rows(20,n,request)
    sizes['20-'+n] = list.length
    for (const x of list) if (!official.has(x.billNo)) official.set(x.billNo,x.billStatus.trim())
  }
  if (!BILLS.every(id=>official.has(id))) throw Error('缺少追蹤中的預算案')
  const items = Object.fromEntries(BILLS.map(id=>[id,official.get(id)]))
  const byId = new Map(agenda.rows.map(a=>[a.id,a]))
  const differences = []
  let annotated = 0
  for (const [id,status] of official) {
    const other = byId.get(id)?.status
    if (!other) throw Error('議案清單缺少立法院已列的案號 '+id)
    if (other===status) continue
    const extra = status==='審查完畢' && other==='審查完畢(三讀)'
    if (extra) annotated++
    differences.push({id,status,other,extra,title:byId.get(id).title.slice(0,78)})
  }
  const d46 = await rows(46,'06',request)
  const d42 = await rows(42,'06',request)
  sizes['46']=d46.length
  sizes['42']=d42.length
  const today=now.toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'})
  const committees={}
  for (const name of COMMITTEES) {
    const hits = d42.filter(x=>x.meetingUnit===name).map(x=>({
      date:rocToIso(x.meetingDateDesc),text:(x.meetingContent||'')+(x.meetingContent2||'')
    })).filter(x=>x.text.includes('116年度')&&x.text.includes('總預算'))
      .map(x=>({date:x.date,summary:summarize(x.text)})).sort((a,b)=>a.date.localeCompare(b.date))
    committees[name]={last:hits.filter(x=>x.date<=today).at(-1)||null,next:hits.find(x=>x.date>today)||null,count:hits.length}
  }
  if (!Object.values(committees).some(c=>c.count)) throw Error('委員會總預算紀錄全數消失')
  const stamp = {ok:true,updatedAt:now.toISOString(),attemptedAt:now.toISOString()}
  return {...stamp,items,source:'data.ly.gov.tw dataset 20',
    check:{sizes,total:official.size,annotated,differences},
    schedule:{...stamp,committees,source:'data.ly.gov.tw dataset 46＋42',
      dataset46:{rows:d46.length,budgetRelated:d46.filter(x=>x.billName.includes('116年度中央政府總預算')).length}}}
}
