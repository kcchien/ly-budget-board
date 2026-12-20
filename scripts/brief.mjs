import {makeFocus} from './focus.mjs'
// 議題和關鍵字由編輯選定。一般新聞詞只用於標題，不反推某案有進度。
export const areas = [
  ['home','居住與房價','building'], ['jobs','薪資與勞動','factory'],
  ['care','醫療與長照','heart'], ['school','教育與育兒','book'],
  ['safety','交通與公共安全','train'], ['defense','國防與外交','shield'],
  ['earth','能源與環境','globe'], ['rights','司法與人權','scale'],
]
export const subjects = [
  ['housing','home','租屋與社宅','房東、房客的權利怎麼分？','租賃住宅 住宅法 租金補貼 社會住宅','租屋 租補 社宅'],
  ['renew','home','都市更新與危老重建','老房子要重建，住戶怎麼參與？','都市更新 都市危險及老舊建築物','都更 危老'],
  ['tax','home','房屋和土地稅','買房、持有房子，各要繳什麼稅？','房屋稅 土地稅 房地合一'],
  ['work','jobs','勞工薪資與工時','加班、休假和薪水，法律怎麼保障？','勞動基準法 最低工資 勞工請假','勞基法 基本工資'],
  ['retire','jobs','勞保與勞退','工作時繳的勞保和勞退，規則怎麼改？','勞工保險 勞工退休金','勞保 勞退'],
  ['pension','care','國民年金','從生育到老年，國民年金提供哪些保障？','國民年金','國保給付'],
  ['employment','jobs','求職與失業保障','失業後可以得到哪些協助？','就業保險 就業服務 職業訓練'],
  ['public','jobs','公教人員保險','公教人員的保險給付怎麼改？','公教人員保險','公保年金 公保給付'],
  ['civil','jobs','公務人員任用','誰可以擔任公務員？','公務人員任用法'],
  ['health','care','健保與就醫','看病的費用，健保負擔多少？','全民健康保險 健保給付 醫療法','健保費 健保點值'],
  ['nurse','care','護理與醫療人力','醫院缺人，政府可以怎麼做？','護理人員 護理師 護理人力 醫療人力','護病比 護理津貼 護理人員法 護理師法'],
  ['elder','care','長照與高齡生活','家人需要照顧時，有哪些支持？','長期照顧 老人福利 長照'],
  ['teach','school','教師待遇','老師的薪水和加給，誰來決定？','教師待遇','教師加薪 教師津貼'],
  ['campus','school','校園與教育資源','學校需要什麼資源，才能照顧每個學生？','學校衛生 國民教育 偏遠地區學校 校舍 特殊教育'],
  ['child','school','托育與孩子的安全','孩子交給誰照顧，怎麼確保安全？','幼兒教育 托育 兒童及少年福利 育兒津貼','托嬰'],
  ['road','safety','行人與道路安全','走路和騎車，怎樣更安全？','道路交通 行人交通 行人安全 道路安全 人行道','行人路權'],
  ['disaster','safety','防災與救災','災害發生前後，誰負責保護居民？','災害防救 災後重建 災後復原 防災','防救災'],
  ['rail','safety','大眾運輸','通勤族怎麼搭得更安全？','鐵路法 大眾捷運 公共運輸 交通月票','台鐵安全 捷運安全'],
  ['military','defense','國防經費','買裝備的錢，需要經過哪些審查？','國防預算 國防特別預算 國防部主管 強化不對稱戰力','軍購 國防經費'],
  ['army','defense','軍人權益與兵役','服役期間有哪些保障？','軍人及其家屬 陸海空軍 兵役法 軍人待遇'],
  ['diplomacy','defense','國際合作','台灣和其他國家簽了哪些協議？','合作協定 司法互助條約 外交部主管 國際合作發展'],
  ['energy','earth','發電與用電','我們用的電，未來從哪裡來？','再生能源 核子反應器 電業法 能源管理 太陽光電 核能發電','核電 綠電'],
  ['air','earth','空氣與氣候','空污和減碳，政府打算怎麼管？','空氣污染 氣候變遷 溫室氣體','空污 碳費'],
  ['water','earth','飲水與環境保護','怎麼保護水源和生活環境？','水污染 飲用水 水庫 廢棄物處理'],
  ['access','rights','身心障礙者權益','從出門到工作，哪些障礙可以消除？','身心障礙者權益保障','身權法 身障權益'],
  ['election','rights','選舉與罷免','投票和罷免的規則要改嗎？','選舉罷免 公民投票法','選罷法'],
  ['justice','rights','犯罪被害人保護','遇到犯罪，受害人可以得到什麼協助？','犯罪被害人 跟蹤騷擾','跟騷法'],
  ['juvenile','rights','少年司法','未成年人遇到司法案件，會怎麼處理？','少年事件處理'],
  ['fraud','rights','防詐與個資','個人資料外洩，誰要負責？','詐欺犯罪 個人資料保護','打詐 個資法'],
  ['budget','budget','中央總預算','國家一整年的錢，審到哪裡了？','中央政府總預算案','總預算 先予動支'],
]
export const taipeiDay = now => now.toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'})
const days = (a,b) => (Date.parse(a)-Date.parse(b))/86400000
const recentFirst = (a,b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id)
const summary = ({id,title,type,org,date,status}) => ({id,title:title.slice(0,82)+(title.length>82?'…':''),type,org,date,status})

// 每個案號只用一次最近日期，日期是資料列所列進度，不能當作實際表決日。
export function makeBrief(agenda, news, calendar, now = new Date(), interest = {}) {
  const today = taipeiDay(now)
  const asOf = taipeiDay(new Date(agenda.at))
  const inWeek = d => d && days(today,d)>=0 && days(today,d)<7
  const upcoming = d => d && days(d,today)>=0 && days(d,today)<7
  const meetings = (calendar?.meetings || []).filter(m=>upcoming(m.date))
  const feed = (news?.articles || []).filter(a=>inWeek(a.date))
  const bills = agenda.rows.filter(a=>a.type==='法律案'||a.type==='中央政府總預算案'||a.type==='條約案')
  const topics = []
  for (const [id,area,label,question,keywords,aliases=''] of subjects) {
    const terms = keywords.split(' ')
    const match = text => terms.some(t=>text.includes(t))
    const related = bills.filter(a=>match(a.title))
    if (!related.length) continue
    const recent = related.filter(a=>a.date<=asOf && inWeek(a.date)).sort(recentFirst)
    const planned = related.filter(a=>a.date>today && upcoming(a.date)).sort((a,b)=>recentFirst(b,a))
    const dates = meetings.filter(m=>match(m.title))
    const tags = [...terms,...aliases.split(' ').filter(Boolean)].filter(t=>!['護理師','護理人員','防災','水庫'].includes(t))
    const articles = feed.filter(a=>tags.some(t=>a.title.includes(t)))
    const outlets = new Set(articles.map(a=>a.name)).size
    const units = new Set(recent.concat(planned).flatMap(a=>a.units)).size
    const count = recent.length+planned.length
    const points = [
      recent.length ? 30 - days(today,recent[0].date)*4 : 0,
      Math.max(0,Math.min(25,outlets*10-5)),
      dates.length ? 20 : planned.length ? 10 : 0,
      Math.min(10,count*2)+Math.min(5,units*2.5),
      Math.min(10,Math.floor((interest[id] || 0)/10)),
    ]
    const latest = related.filter(a=>a.date && a.date<=asOf && a.date<=today).sort(recentFirst)
    const picks = []
    for (const a of latest) {
      if (!picks.some(p=>p.status===a.status)) picks.push(summary(a))
      if (picks.length===3) break
    }
    topics.push({id,area,label,question,terms,tags,total:related.length,points,
      score:points.reduce((sum,n)=>sum+n,0),outlets,articles,dates,units,
      recent:recent.length,planned:planned.length,first:planned[0] && summary(planned[0]),picks})
  }
  topics.sort((a,b)=>b.score-a.score || b.recent-a.recent || a.id.localeCompare(b.id))
  const updates = []
  const seen = new Set()
  for (const a of bills.filter(a=>inWeek(a.date) && a.date<=asOf).sort(recentFirst)) {
    const group = topics.find(t=>t.terms.some(term=>a.title.includes(term)))
    const key = group?.id || a.title.slice(0,12)
    if (seen.has(key)) continue
    seen.add(key)
    updates.push({...summary(a), label:group?.label})
    if (updates.length===8) break
  }
  return {focus:makeFocus(agenda,news,today,asOf,interest),at:now.toISOString(),day:today,asOf,total:agenda.rows.length,areas,topics,updates,
    sources:news?.sources || [],calendarOK:!!calendar,meetings}
}
