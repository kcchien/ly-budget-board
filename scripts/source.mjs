// 只有程式內的來源名稱與固定錯誤類別可以進入公開紀錄。
export class SourceError extends Error {
  constructor(message, transient = false) {
    super(message)
    this.transient = transient
  }
}

export async function readJSON(request, url, source) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const signal = AbortSignal.timeout(attempt ? 30000 : 20000)
    let reason
    try {
      const response = await request(url, {signal})
      if (response.ok) return await response.json()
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
