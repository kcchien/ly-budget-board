import {verifiedCalendar} from './calendar.mjs'
import {readJSON} from './source.mjs'

const BILLS=['301110233820000','301110158310000','301110233830000','301110065670000','301110155750000','301110043590000','301110160280000','301110156750000','301110173820000','301110216360000'];
function rocToIso(desc){
 const m=String(desc||'').match(/^(\d{3})\/(\d{2})\/(\d{2})/);
 if(!m)return null;
 return `${Number(m[1])+1911}-${m[2]}-${m[3]}`;
}
async function rows(id,session,request) {
  const q = new URLSearchParams({term:11,sessionPeriod:session,sessionTimes:'',meetingTimes:''})
  if (id===20) for (const field of ['billName','billOrg','billProposer','billCosignatory']) q.set(field,'')
  if (id===42) for (const field of ['coChairman','attendLegislator']) q.set(field,'')
  q.set('fileType','json')
  const label = '立法院資料集 '+id+' 第 '+session+' 會期'
  const {dataList:list} = await readJSON(request, 'https://data.ly.gov.tw/odw/ID'+id+'Action.action?'+q, label)
  if (!Array.isArray(list) || !list.length || list.some(x=>x.term!=='11'||x.sessionPeriod!==session ||
    (id===42 ? !x.meetingUnit || !rocToIso(x.meetingDateDesc) :
      !/^\d{15}$/.test(x.billNo) || !x.billName || (id===20 && !x.billStatus?.trim()))))
    throw Error('資料集 '+id+' 第 '+session+' 會期缺資料或格式有誤')
  return list
}

export async function officialReport(agenda,now=new Date(),request=fetch,calendar) {
  const official = new Map()
  const sizes = {}
  // 同時最多讀兩個會期。依新到舊合併，避免網路回應順序改變同案採用的紀錄。
  for (const sessions of [['06','05'],['04','03'],['02','01']]) {
    const lists = await Promise.all(sessions.map(n => rows(20,n,request)))
    for (const [i,list] of lists.entries()) {
      sizes['20-'+sessions[i]] = list.length
      for (const x of list) if (!official.has(x.billNo)) official.set(x.billNo,x.billStatus.trim())
    }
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
  const [d46,d42] = await Promise.all([rows(46,'06',request),rows(42,'06',request)])
  sizes['46']=d46.length
  sizes['42']=d42.length
  const {schedule}=calendar || await verifiedCalendar(request,now)
  const stamp = {ok:true,updatedAt:now.toISOString(),attemptedAt:now.toISOString()}
  return {...stamp,items,source:'data.ly.gov.tw dataset 20',
    check:{sizes,total:official.size,annotated,differences},
    schedule:{...schedule,
      dataset46:{rows:d46.length,budgetRelated:d46.filter(x=>x.billName.includes('116年度中央政府總預算')).length}}}
}
