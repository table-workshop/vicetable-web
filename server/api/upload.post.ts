/**
 * 图片上传代理：浏览器 multipart -> 安装时配置的 API Origin/upload/full
 *
 * 单独开一条路由的原因（实测）：
 *  - `/api/[...path]` 走的是 text 取 body，multipart 会被破坏；
 *  - `/upload/full` 的 token 只能出现在 **query 或 form 字段其中一处**，
 *    两处都带会返回「用户未登录或Token验证失败」；
 *  - vt_token 是 httpOnly cookie，浏览器读不到，必须由服务端塞进 query。
 * 所以这里原样转发原始字节（含 boundary），token 走 query。
 */
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

export default defineEventHandler(async (event) => {
  if (!API_CONFIGURED) {
    setResponseStatus(event, 503)
    return { code: 0, msg: '服务端未配置 API 域名（NUXT_API_HOST）' }
  }

  const token = getCookie(event, 'vt_token') || ''
  const type = getHeader(event, 'content-type') || ''

  if (!token) {
    setResponseStatus(event, 401)
    return { code: 0, msg: '请先登录' }
  }
  if (!type.toLowerCase().includes('multipart/form-data')) {
    setResponseStatus(event, 415)
    return { code: 0, msg: '只接收 multipart/form-data' }
  }
  const declared = Number(getHeader(event, 'content-length') || 0)
  if (declared > MAX_UPLOAD_BYTES) {
    setResponseStatus(event, 413)
    return { code: 0, msg: '文件不能超过 10MB' }
  }

  const body = (await readRawBody(event, false)) as Buffer | undefined
  if (!body?.length) {
    setResponseStatus(event, 400)
    return { code: 0, msg: '没有收到文件' }
  }
  if (body.length > MAX_UPLOAD_BYTES) {
    setResponseStatus(event, 413)
    return { code: 0, msg: '文件不能超过 10MB' }
  }

  try {
    const res = await fetch(`${API_ORIGIN}/upload/full?token=${encodeURIComponent(token)}`, {
      method: 'POST',
      headers: { host: API_HOST, 'content-type': type },
      body: new Blob([new Uint8Array(body)]),
      signal: AbortSignal.timeout(20000)
    })
    const text = await res.text()
    setHeader(event, 'cache-control', 'no-store')
    setHeader(event, 'x-content-type-options', 'nosniff')
    if (!text) {
      setResponseStatus(event, 502)
      return { code: 0, msg: '上传服务返回异常' }
    }
    try {
      const parsed = JSON.parse(text) as unknown
      setResponseStatus(event, res.status)
      return parsed
    } catch {
      setResponseStatus(event, 502)
      return { code: 0, msg: '上传服务返回异常' }
    }
  } catch {
    setResponseStatus(event, 502)
    setHeader(event, 'cache-control', 'no-store')
    return { code: 0, msg: '上传服务暂时不可用' }
  }
})