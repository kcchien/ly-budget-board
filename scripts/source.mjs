// 只有程式內的來源名稱與固定錯誤類別可以進入公開紀錄。
export class SourceError extends Error {
  constructor(message, transient = false) {
    super(message)
    this.transient = transient
  }
}

export const readJSON = (request,url,source) => read(request,url,source,'json')
export const readText = (request,url,source) => read(request,url,source,'text')

async function read(request, url, source, format) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const signal = AbortSignal.timeout(attempt ? 30000 : 20000)
    let reason
    try {
      const response = await request(url, {signal,headers:format==='text' ?
        {'User-Agent':'LyBudgetBoard/1.0 (https://github.com/kcchien/ly-budget-board; public data audit)'} : undefined})
      if (response.ok) return await response[format]()
      const status = response.status
      reason = 'HTTP ' + status
      await response.body?.cancel()
      if (response.headers.has('Retry-After') || (status !== 408 && status < 500))
        throw new SourceError(source + ' 無法讀取（' + reason + '）')
    } catch (error) {
      if (error instanceof SourceError) throw error
      if (error instanceof SyntaxError) throw new SourceError(source + ' 回傳格式錯誤')
      reason = signal.aborted || error.name === 'TimeoutError' ? '逾時' : '連線中斷'
    }
    if (attempt) throw new SourceError(source + ' 重試後仍無法讀取（' + reason + '）', true)
    await new Promise(resolve => setTimeout(resolve, 500))
  }
}
