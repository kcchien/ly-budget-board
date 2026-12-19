const flowTerms = new Map([
  ['排入院會', '列進全體立委的議程'],
  ['交付審查', '交給委員會看細節'],
  ['委員會審查', '立委分組討論內容'],
  ['委員會發文', '委員會正式送出文件'],
  ['交付查照', '把資料交給立委查閱'],
  ['黨團協商', '各黨團代表討論歧見'],
  ['逕付二讀', '跳過委員會初審，進入二讀程序'],
  ['三讀', '院會處理全案的最後一關'],
  ['咨請公布', '立法院請總統公布'],
])

// 同一會次可能有多個日期，也可能列出多筆程序。保留整組日期，不猜哪一天表決。
function flowTimeline(rows, asOf) {
  const groups = new Map()
  for (const row of rows) {
    const dates = [...new Set(row.日期 || [])].filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort()
    const unit = row['院會/委員會'] || '單位未列'
    const key = JSON.stringify([dates, unit, row.會議代碼 || row.會期])
    if (!groups.has(key)) groups.set(key, {dates, unit, code: row.會議代碼, events: []})
    const status = row.狀態 || '狀態未列'
    groups.get(key).events.push(row.公布狀態 ? status + '（' + row.公布狀態 + '）' : status)
  }
  const ordered = [...groups.values()].sort((a, b) => (a.dates[0] || 'Z').localeCompare(b.dates[0] || 'Z'))
  return ordered.map(({dates, unit, code, events}) => {
    const days = dates.map(d => {
      const planned = d > asOf
      return `<time datetime="${d}" class="${planned ? 'planned' : ''}">${planned ? '預排 ' : ''}${d.replaceAll('-', '/')}</time>`
    })
    return `<li data-meeting="${esc(code || '')}"><div>${days.join('') || '日期未列'}<b>${esc(unit)}</b></div>
      ${events.map(event => {
        const term = event.split(/\s*[（(]/)[0]
        const hint = flowTerms.get(term)
        return `<p>${hint ? `<b>${hint}</b><br>` : ''}${esc(event)}</p>`
      }).join('')}</li>`
  }).join('')
}

function flowPerson(name) {
  for (const [slug, members] of Object.entries(MEMBERS)) {
    const person = members.find(m => m.name === name)
    if (person) return `<button data-member="${esc(name)}" data-c="${esc(slug)}">${memberName(name, person.party)} <small>${esc(person.party)}</small></button>`
  }
  return `<span>${esc(name)}</span>`
}

function flowList(title, items, count) {
  if (!items.length) return ''
  const group = rows => `<div class="flow-items">${rows.join('')}</div>`
  return `<b>${title}</b>${group(items.slice(0, count))}
    ${items.length > count ? `<details><summary>看其餘 ${items.length - count} ${title.endsWith('人') ? '位' : '筆'}${title}</summary>${group(items.slice(count))}</details>` : ''}`
}

function flowLinks(data) {
  const names = flowList('提案人', (data.提案人 || []).map(flowPerson), 5)
    + flowList('連署人', (data.連署人 || []).map(flowPerson), 3)
  const related = (data.關連議案 || []).filter(b => /^\d{15}$/.test(b.議案編號) && b.議案編號 !== data.議案編號).map(b => {
    const id = b.議案編號
    const label = (b.議案名稱 || '').slice(0, 52) + (b.議案名稱?.length > 52 ? '…' : '') + ' ' + id
    return id.slice(3, 5) === '11' ? `<a href="#agenda/${id}">${esc(label)} →</a>`
      : link(label, 'https://ppg.ly.gov.tw/ppg/bills/' + id + '/details')
  })
  const files = (data.相關附件 || []).filter(f => /^https:\/\/ppg\.ly\.gov\.tw\/ppg\/download\//.test(f.網址))
    .map(f => link(f.名稱 || '附件', f.網址))
  const reason = data.案由 && !data.案由.includes(data.議案名稱)
    ? `<p><b>案由原文${data.案由.length > 120 ? '節錄' : ''}</b><br>${esc(data.案由.slice(0, 120))}${data.案由.length > 120 ? '…' : ''}</p>` : ''
  return `<div class="flow-links">${names ? `<h3>誰提出、誰連署？</h3>${names}
    <p class="note">連署不代表最後會投贊成票。黨籍依 2026/12/19 第 11 屆第 6 會期名單，提案當時可能不同。</p>` : ''}
    ${reason}${flowList('提案文件', files, 4)}${flowList('相關議案', related, 3)}</div>`
}

// 從人物、預算專區返回原案時重用同一份資料，避免連續重抓會議紀錄。
const flowCache = new Map()
async function readFlow(path) {
  const entry = flowCache.get(path)
  if (entry && Date.now() - entry.time < 300000) return entry.request
  const request = fetch('https://v2.ly.govapi.tw/bills/' + path, {
    signal:AbortSignal.timeout(10000), referrerPolicy:'no-referrer', redirect:'error',
  }).then(async r => {
    if (!r.ok) throw Error('議案查詢失敗')
    const result = await r.json()
    if (result.error || (path.includes('/') ? !Array.isArray(result.meets) : result.data?.議案編號 !== path))
      throw Error('議案資料不符')
    return result
  })
  if (flowCache.size >= 12) flowCache.delete(flowCache.keys().next().value)
  flowCache.set(path, {request, time:Date.now()})
  try { return await request }
  catch (error) {
    if (flowCache.get(path)?.request === request) flowCache.delete(path)
    throw error
  }
}

// 同一會次可跨多天、不同場地。只補入案號、會議代碼和日期都對得上的資料。
async function flowMeetings(body, id) {
  const query = new URLSearchParams({limit: '5'})
  for (const field of ['會議代碼', '會議資料.會議編號', '會議資料.日期', '會議資料.會議地點', '公報會議資訊'])
    query.append('output_fields', field)
  const note = body.querySelector('.flow-meet-note')
  try {
    const {meets} = await readFlow(id + '/meets?' + query)
    let found = false
    for (const li of body.querySelectorAll('[data-meeting]')) {
      const meet = meets.find(m => m.會議代碼 && m.會議代碼 === li.dataset.meeting &&
        m.議事網資料?.some(r => r.關係文書?.議案?.some(b => b.議案編號 === id)))
      if (!meet) continue
      for (const {dateTime} of li.querySelectorAll('time')) {
        const day = meet.會議資料?.find(d => d.日期 === dateTime)
        if (!day) continue
        const names = (meet.公報會議資訊 || []).filter(d => d.日期 === dateTime && d.主席)
          .flatMap(d => d.主席.split(/\n/)).map(name => name.trim())
          .filter(name => /^[\p{L}‧·]{2,16}$/u.test(name))
        const chair = [...new Set(names)].join('、') || '未查得'
        const source = /^https:\/\/ppg\.ly\.gov\.tw\/ppg\/sittings\/\d+\/details\?/.test(day.ppg_url)
          ? link('會議資料', day.ppg_url) : ''
        li.insertAdjacentHTML('beforeend', `<div class="flow-room">${dateTime.slice(5).replace('-', '/')}　${esc(day.會議地點 || '地點未列')}　${source}<br>公報主席　${esc(chair)}</div>`)
        found = true
      }
    }
    note.textContent = found ? '最多對照 5 個會次。主席主持當天會議，無法單憑主持身分判斷誰造成延誤。' : '未查得可對應的會議地點與主席。'
  } catch {
    note.textContent = '暫時無法核對各次會議地點與主席，仍可查立法院原文。'
    const retry = document.createElement('button')
    retry.textContent = '重查會議'
    retry.onclick = () => {
      note.textContent = '正在比對會議地點與主席…'
      flowMeetings(body, id)
    }
    note.append(retry)
  }
}

async function showFlow(el, id, asOf) {
  const body = document.createElement('div')
  body.textContent = '正在查詢議案紀錄…'
  body.setAttribute('role', 'status')
  el.replaceChildren(body)
  try {
    if (!/^\d{15}$/.test(id)) throw Error('案號格式錯誤')
    const {data} = await readFlow(id)
    const list = flowTimeline(data.議案流程 || [], asOf)
    body.removeAttribute('role')
    body.innerHTML = `${flowLinks(data)}<h3>議案時間軸</h3>
      ${list ? `<p class="note">同一次會議可能開好幾天。排入議程不代表已經表決。</p>
      <p class="note flow-meet-note">正在比對會議地點與主席…</p>
      <ol class="issue-flow">${list}</ol>` : '這個案號還沒有列出流程與會議資料，請到立法院查原文。'}`
    if (list && body.isConnected) await flowMeetings(body, id)
  } catch {
    body.textContent = '暫時讀不到議案流程，請查立法院原文。 '
    const retry = document.createElement('button')
    retry.textContent = '重新查詢'
    retry.onclick = () => showFlow(el, id, asOf)
    body.append(retry)
  }
}
