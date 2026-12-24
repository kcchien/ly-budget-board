const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const base=process.argv[2] || 'http://127.0.0.1:8136',out=process.argv[3] || '/tmp/committee66-evidence'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})})
const results=[]
try {
for(const width of [320,390,1280]) for(const big of [false,true]) {
  const context=await browser.newContext({viewport:{width,height:900},permissions:['clipboard-read','clipboard-write']})
  // 本機 API 替身不寫入關注，不干擾公開分享端點。
  await context.route('**/api/**',r=>r.fulfill({status:503,json:{error:'離線驗收'}}))
  const page=await context.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(base+'/#board')
  await page.locator('#homeCommittees .home-comm').first().waitFor({state:'attached'})
  await page.evaluate(big=>document.documentElement.classList.toggle('big',big),big)
  const committees=await page.evaluate(()=>window.BOARD.committees.map(c=>({slug:c.slug,...CommitteeReview.summary(c,CommitteeReview.today())})))
  await page.locator('#chartToggle').count().then(async n=>{if(n) await page.locator('#chartToggle').click()})
  // 圖表區由既有收支圖表按鈕展開。
  if(!await page.locator('#homeCommittees').isVisible()) await page.getByRole('button',{name:'看收支圖表'}).click()
  assert.equal(await page.locator('#homeCommittees .home-comm:visible').count(),8)
  for(const c of committees) {
    const button=page.locator('#homeCommittees [data-committee="'+c.slug+'"]')
    const text=await button.innerText()
    for(const r of c.records) for(const value of [r.agency,r.label,r.scope]) assert.ok(text.includes(value))
    // 看板摘要只在全部階段待查時畫一條空進度條，其他情況不畫。
    assert.equal(await button.locator('.seg.now,.seg.done').count(),0)
    assert.equal(await button.locator('.seg').count(),c.records.every(r=>r.stage===null)?4:0)
  }
  await page.locator('#homeCommittees').screenshot({path:`${out}/board-summary-${width}${big?'-big':''}.png`})
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  for(const c of committees) {
    await page.goto(base+'/#committees/'+c.slug)
    await page.locator('#drawer[open]').waitFor()
    const details=await page.locator('#drawer .agency-reviews').innerText()
    for(const r of c.records) for(const value of [r.agency,r.label,r.scope,r.note || r.agenda]) assert.ok(details.includes(value))
    await page.goto(base+'/share/committees/'+c.slug)
    await page.locator('[data-copy-text]').waitFor()
    await page.evaluate(big=>document.documentElement.classList.toggle('big',big),big)
    const body=await page.locator('main').innerText()
    const data=await (await page.request.get(base+'/share/committees/'+c.slug+'/data.json')).json()
    for(const r of c.records) for(const value of [r.agency,r.label,r.scope,r.note || r.agenda,r.url]) {
      if(value!==r.url) assert.ok(body.includes(value),value)
    }
    // 分享文字放不下全部時，每筆不是整筆列出，就是計入「另有 N 筆」。
    const shown=c.records.filter(r=>[r.agency,r.label,r.scope].every(value=>data.text.includes(value))).length
    assert.ok(shown>0 && (shown===c.records.length || data.text.includes('另有 '+(c.records.length-shown)+' 筆')),data.text)
    assert.ok(data.text.length<=250)
    assert.doesNotMatch(data.text,/https?:/)
    for(const platform of ['threads','line']) {const link=new URL(data[platform]);assert.equal(link.searchParams.get('text'),data.text);assert.equal(link.searchParams.get('url'),data.url);assert.ok(data[platform].length<2100)}
    await page.locator('[data-copy-text]').focus();await page.keyboard.press('Enter')
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),data.text+'\n'+data.url)
    const decoded=await page.evaluate(async()=>{
      const blob=await (await fetch(location.pathname+'/image.png')).blob()
      const image=await createImageBitmap(blob)
      return {type:blob.type,width:image.width,height:image.height}
    })
    assert.deepEqual(decoded,{type:'image/png',width:1200,height:630})
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    await page.screenshot({path:`${out}/share-${c.slug}-${width}${big?'-big':''}.png`,fullPage:true})
    if(width===390&&!big) await writeFile(`${out}/og-${c.slug}.png`,await (await page.request.get(base+'/share/committees/'+c.slug+'/image.png')).body())
    results.push({width,big,committee:c.slug,records:c.records.length,clipboard:true,png:decoded,overflow:false})
  }
  assert.deepEqual(errors,[])
  await context.close()
}
console.log(JSON.stringify({base,browser:browser.version(),results},null,2))
} finally {await browser.close()}
