/**
 * 图片上传代理：浏览器 multipart -> https://gtaapi.tbwork.cn/upload/full
 *
 * 单独开一条路由的原因（实测）：
 *  - `/api/[...path]` 走的是 text 取 body，multipart 会被破坏；
 *  - `/upload/full` 的 token 只能出现在 **query 或 form 字段其中一处**，
 *    两处都带会返回「用户未登录或Token验证失败」；
 *  - vt_token 是 httpOnly cookie，浏览器读不到，必须由服务端塞进 query。
 * 所以这里原样转发原始字节（含 boundary），token 走 query。
 */
const API_HOST = 'gtaapi.tbwork.cn'
const API_ORIGIN = `https://${API_HOST}`

export default defineEventHandler(async (event) => {
  const token = getCookie(event, 'vt_token') || ''
  const type = getHeader(event, 'content-type') || ''

  if (!token) {
    setResponseStatus(event, 200)
    return { code: 0, msg: '请先登录' }
  }
  if (!type.toLowerCase().includes('multipart/form-data')) {
    setResponseStatus(event, 200)
    return { code: 0, msg: '只接收 multipart/form-data' }
  }

  const body = (await readRawBody(event, false)) as Buffer | undefined

  // 原样转发原始字节（含 multipart boundary）。Buffer 不是合法 BodyInit，
  // 包成 Blob 既保留字节又满足 fetch 的类型。
  const res = await fetch(`${API_ORIGIN}/upload/full?token=${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { host: API_HOST, 'content-type': type },
    body: new Blob([body ?? Buffer.alloc(0)])
  })

  setHeader(event, 'cache-control', 'no-store')
  // 上游回的是 JSON 文本；这里必须解析成对象再返回，否则客户端拿到字符串、
  // 取不到 data.url（图片/头像上传都会静默失败）。
  const text = await res.text()
  return JSON.parse(text)
})