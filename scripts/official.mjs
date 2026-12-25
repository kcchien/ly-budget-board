import {verifiedCalendar} from './calendar.mjs'
import {readJSON,SourceError,isolatedLimit} from './source.mjs'

const BILLS=['301110233820000','301110158310000','301110233830000','301110065670000','301110155750000','301110043590000','301110160280000','301110156750000','301110173820000','301110216360000'];
function rocToIso(desc){
 const m=String(desc||'').match(/^(\d{3})\/(\d{2})\/(\d{2})/);
 if(!m)return null;
 return `${Number(m[1])+1911}-${m[2]}-${m[3]}`;
}
async function rows(id,session,request,review) {
  const q = new URLSearchParams({term:11,sessionPeriod:session,sessionTimes:'',meetingTimes:''})
  if (id===20) for (const field of ['billName','billOrg','billProposer','billCosignatory']) q.set(field,'')
  if (id===42) for (const field of ['coChairman','attendLegislator']) q.set(field,'')
  q.set('fileType','json')
  const label = '立法院資料集 '+id+' 第 '+session+' 會期'
  const {dataList:list} = await readJSON(request, 'https://data.ly.gov.tw/odw/ID'+id+'Action.action?'+q, label)
  const valid = Array.isArray(list) ? list.filter(x=>x.term==='11' && x.sessionPeriod===session &&
    (id===42 ? x.meetingUnit && rocToIso(x.meetingDateDesc) :
      /^\d{15}$/.test(x.billNo) && x.billName && (id!==20 || x.billStatus?.trim()))) : []
  const bad = valid.length ? list.length-valid.length : 0
  if (!valid.length || bad>isolatedLimit) throw new SourceError(label+'缺資料或格式有誤')
  if (bad) review.push(label+'有 '+bad+' 列欄位不完整，已略過')
  return valid
}

// calendar 最後才執行。逐場查議事網最花時間，也最容易用完每次執行的查詢額度，
// 出狀況時只影響場次，不拖累前面已經取得的議案和立法院資料。
export async function officialReport(agenda,now=new Date(),request=fetch,calendar=()=>verifiedCalendar(request,now)) {
  const official = new Map()
  const sizes = {}
  const review = []
  // 同時最多讀兩個會期。依新到舊合併，避免網路回應順序改變同案採用的紀錄。
  for (const sessions of [['06','05'],['04','03'],['02','01']]) {
    const lists = await Promise.all(sessions.map(n => rows(20,n,request,review)))
    for (const [i,list] of lists.entries()) {
      sizes['20-'+sessions[i]] = list.length
      for (const x of list) if (!official.has(x.billNo)) official.set(x.billNo,x.billStatus.trim())
    }
  }
  const tracked = BILLS.filter(id=>official.has(id))
  if (!tracked.length) throw new SourceError('立法院資料集 20 缺少全部追蹤中的預算案')
  for (const id of BILLS) if (!official.has(id)) review.push('立法院資料集 20 缺少追蹤中的預算案 '+id)
  const items = Object.fromEntries(tracked.map(id=>[id,official.get(id)]))
  const byId = new Map(agenda.rows.map(a=>[a.id,a]))
  const differences = []
  const missing = []
  let annotated = 0
  for (const [id,status] of official) {
    const other = byId.get(id)?.status
    if (!other) {
      missing.push(id)
      continue
    }
    if (other===status) continue
    const extra = status==='審查完畢' && other==='審查完畢(三讀)'
    if (extra) annotated++
    differences.push({id,status,other,extra,title:byId.get(id).title.slice(0,78)})
  }
  if (missing.length>isolatedLimit) throw new SourceError('LYAPI 缺少 '+missing.length+' 筆立法院已列的議案，例如 '+missing[0])
  const [d46,d42] = await Promise.all([rows(46,'06',request,review),rows(42,'06',request,review)])
  sizes['46']=d46.length
  sizes['42']=d42.length
  const {schedule}=await calendar()
  const stamp = {ok:true,updatedAt:now.toISOString(),attemptedAt:now.toISOString()}
  return {...stamp,items,source:'data.ly.gov.tw dataset 20',
    check:{sizes,total:official.size-missing.length,annotated,differences,missing,review},
    schedule:{...schedule,
      dataset46:{rows:d46.length,budgetRelated:d46.filter(x=>x.billName.includes('116年度中央政府總預算')).length}}}
}
