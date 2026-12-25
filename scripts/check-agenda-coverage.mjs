// 先執行完整來源建置，再以受控資料重現日期邊界；不連線寫入任何服務。
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base=process.argv[2] || 'http://localhost:8788'
const output=process.argv[3] || '/tmp/agenda-coverage-81'
const source=JSON.parse(await readFile('public/brief.json','utf8'))
await mkdir(output,{recursive:true})
const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),chromiumSandbox:true})
const results=[]
const record={date:'2026-12-25',time:'09:00-12:00',unit:'內政委員會',room:'紅樓 202 會議室',
  title:'住宅法修正草案及相關配套措施公聽會',content:'住宅法修正草案',url:'https://www.ly.gov.tw/Pages/MeetingList.aspx?nodeid=135'}
try {
 for(const width of [320,390,1280])for(const big of [false,true]) {
  const context=await browser.newContext({viewport:{width,height:900},timezoneId:'Asia/Taipei'})
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.clock.install({time:new Date('2026-12-24T00:00:00Z')})
  let data={...source,day:'2026-12-23',at:'2026-12-24T00:00:00Z',calendarOK:true,meetings:[record]}
  await page.route('**/api/**',route=>{
    const path=new URL(route.request().url()).pathname
    assert.equal(route.request().method(),'GET','不得寫入服務')
    return route.fulfill({json:path==='/api/brief'?data:path==='/api/subscribe'?{items:[]}: {}})
  })
  await page.goto(base+'/#home')
  await page.locator('#week [data-date]').first().waitFor()
  if(big) await page.locator('#fontBtn').click()
  const select=async date=>{
    const button=page.locator(`#week [data-date="${date}"]`)
    await button.focus();await page.keyboard.press('Enter')
    assert.equal(await button.getAttribute('aria-pressed'),'true')
    assert.equal(await button.evaluate(el=>el===document.activeElement),true)
    assert.notEqual(await button.evaluate(el=>getComputedStyle(el).outlineStyle),'none')
  }
  await select('2026-12-30')
  assert.match(await page.locator('#dayList').innerText(),/未涵蓋/)
  assert.doesNotMatch(await page.locator('#dayList').innerText(),/未列出當日/)
  await page.locator('#week').screenshot({path:`${output}/home-uncovered-${width}${big?'-big':''}.png`})
  await select('2026-12-29')
  assert.match(await page.locator('#dayList').innerText(),/涵蓋這一天，但未列出/)
  await select('2026-12-25')
  assert.match(await page.locator('#dayList').innerText(),/住宅法/)
  // 場次預設收合，鍵盤可展開並走到裡面的操作。
  const summary=page.locator('#dayList .meeting > summary')
  assert.equal(await page.locator('#dayList [data-meeting-calendar]').isVisible(),false)
  await summary.focus();await page.keyboard.press('Enter')
  assert.notEqual(await summary.evaluate(el=>getComputedStyle(el).outlineStyle),'none')
  assert.match(await page.locator('#dayList').innerText(),/紅樓 202 會議室/)
  assert.equal((await page.locator('#week').innerText()).split('預報可能臨時異動').length-1,1)
  const download=page.waitForEvent('download')
  await page.locator('#dayList [data-meeting-calendar]').click()
  const file=await download
  assert.match(await readFile(await file.path(),'utf8'),/TRIGGER:-PT15M/)
  await page.locator('#week').screenshot({path:`${output}/home-meeting-${width}${big?'-big':''}.png`})
  const fit=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`${width} 大字 ${big} 橫向溢出`)
  await fit()
  await page.goto(base+'/#topic/housing')
  const section=page.locator('[data-page="topic"] section').first()
  await section.waitFor()
  assert.match(await section.innerText(),/僅比對 2026-12-24 至 2026-12-29/)
  await section.screenshot({path:`${output}/topic-${width}${big?'-big':''}.png`})
  await fit()
  data={...data,calendarOK:false}
  await page.reload();await section.waitFor()
  assert.match(await section.innerText(),/來源暫時無法讀取/)
  assert.doesNotMatch(await section.innerText(),/僅比對/)
  assert.equal(await section.locator('[data-meeting-calendar]').count(),0)
  await page.goto(base+'/#home');await page.locator('#week [data-date]').first().waitFor()
  await select('2026-12-25')
  assert.match(await page.locator('#dayList').innerText(),/議程讀取失敗/)
  assert.equal(await page.locator('#dayList [data-meeting-calendar]').count(),0)
  await select('2026-12-29')
  assert.match(await page.locator('#dayList').innerText(),/議程讀取失敗/)
  assert.doesNotMatch(await page.locator('#dayList').innerText(),/未列出當日/)
  await select('2026-12-30')
  assert.match(await page.locator('#dayList').innerText(),/未涵蓋/)
  data={...data,calendarOK:true,day:'2026-12-24'}
  await page.goto(base+'/#topic/housing');await page.reload();await section.waitFor()
  assert.match(await section.innerText(),/僅比對 2026-12-24 至 2026-12-30/)
  assert.equal(await section.locator('[data-meeting-calendar]').count(),1)
  // 一天九場仍不讓手機首頁拉長；過了預定結束時間的場次收成一組。
  const day={...data,meetings:Array.from({length:9},(_,i)=>({...record,date:'2026-12-24',time:i?'09:00-17:30':'08:00-08:30',
    title:'116年度中央政府總預算案關於財政部、國庫署、賦稅署、臺北國稅局、高雄國稅局、北區國稅局及所屬單位預算（處理）等議程'}))}
  data=day
  await page.goto(base+'/#home');await page.reload();await page.locator('#dayList .meeting').first().waitFor()
  assert.equal(await page.locator('#dayList > .meeting').count(),9)
  assert.match(await page.locator('#dayStatus').innerText(),/列出 9 場/)
  if (width===390 && !big) assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight)<7000,'手機首頁超過 7,000px')
  await page.clock.setSystemTime(new Date('2026-12-24T01:00:00Z'))
  await select('2026-12-24')
  assert.equal(await page.locator('#dayList > .meeting').count(),8)
  assert.match(await page.locator('#dayList .meeting-past > summary').innerText(),/已過預定時間的 1 場/)
  await fit()
  await page.clock.setSystemTime(new Date('2026-12-24T00:00:00Z'))
  data={...day,meetings:[record]}
  // 跨台北午夜後，點日期重算當前七天並保留鍵盤焦點。
  await page.goto(base+'/#home');await page.reload();await page.locator('#week [data-date]').first().waitFor()
  await page.clock.setSystemTime(new Date('2026-12-24T16:00:00Z'))
  await select('2026-12-25')
  assert.equal(await page.locator('#week [data-date="2026-12-24"]').count(),0)
  assert.match(await page.locator('#week [data-date="2026-12-31"]').innerText(),/未涵蓋/)
  await page.clock.setSystemTime(new Date('2027-01-01T00:00:00Z'))
  await page.goto(base+'/#topic/housing');await section.waitFor()
  assert.match(await section.innerText(),/未涵蓋目前七天/)
  assert.doesNotMatch(await section.innerText(),/比對|沒有配對到/)
  data={...data,day:'2026-12-29',at:'2027-01-01T00:00:00Z',meetings:[{...record,date:'2027-01-02'}]}
  await page.reload();await section.waitFor()
  assert.match(await section.innerText(),/僅比對 2027-01-01 至 2027-01-04/)
  await fit()
  assert.deepEqual(errors,[])
  results.push({width,height:900,big,checks:['未涵蓋','空日','場次','來源失敗與恢復','正常新資料','跨日焦點','跨年','無重疊','收合與鍵盤展開','九場與已過時間','提醒下載','無橫向溢出'],errors})
  await context.close()
 }
 console.log(JSON.stringify(results,null,2))
 await writeFile(output+'/browser-results.json',JSON.stringify(results,null,2)+'\n')
} finally {await browser.close()}
