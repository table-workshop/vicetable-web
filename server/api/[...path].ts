/**
 * 同源 BFF 反代：/api/** -> https://gtaapi.tbwork.cn/**
 * 作用有三：
 *  1) 把 Host 头钉死成 gtaapi.tbwork.cn，过掉后端的域名授权校验；
 *  2) token 收在 httpOnly cookie（vt_token）里，由服务端补齐 token 参数，浏览器拿不到明文 token；
 *  3) 统一 no-store，避免 CDN 缓存个性化数据。
 */
const API_HOST = 'gtaapi.tbwork.cn'
const API_ORIGIN = `https://${API_HOST}`

/** 后台那套接口有四种传参姿势，token 分别落在 query / params JSON / form 字段里 */
function withTokenInParams(json: string | undefined, token: string): string | undefined {
  if (!json) return json
  try {
    const obj = JSON.parse(json) as Record<string, unknown>
    if (typeof obj.token === 'string' && obj.token) return json
    obj.token = token
    return JSON.stringify(obj)
  } catch {
    return json
  }
}

export default defineEventHandler(async (event) => {
  const path = getRouterParam(event, 'path') || ''
  const url = getRequestURL(event)
  const token = getCookie(event, 'vt_token') || ''

  const method = event.method
  const headers = new Headers()
  headers.set('host', API_HOST)
  headers.set('accept', 'application/json, text/plain, */*')

  const incomingType = getHeader(event, 'content-type')
  if (incomingType) headers.set('content-type', incomingType)

  let search = url.search
  let body: BodyInit | undefined

  if (method === 'GET' || method === 'HEAD') {
    if (token && !url.searchParams.has('token')) {
      const q = new URLSearchParams(url.searchParams)
      q.set('token', token)
      search = `?${q.toString()}`
    }
  } else {
    // 必须按 utf-8 取文本：传 false 会拿到 Buffer，URLSearchParams 会直接抛
    // "Each query pair must be an iterable [name, value] tuple"
    const raw = ((await readRawBody(event, 'utf-8')) || '') as string
    const type = (incomingType || '').toLowerCase()

    if (token && type.includes('x-www-form-urlencoded') && raw) {
      const form = new URLSearchParams(raw)
      if (form.has('params')) {
        const filled = withTokenInParams(form.get('params') || undefined, token)
        if (filled) form.set('params', filled)
      } else if (!form.has('token')) {
        form.set('token', token)
      }
      body = form.toString()
    } else {
      body = raw
    }
  }

  const res = await fetch(`${API_ORIGIN}/${path}${search}`, { method, headers, body })

  setResponseStatus(event, res.status)
  const type = res.headers.get('content-type')
  if (type) setHeader(event, 'content-type', type)
  setHeader(event, 'cache-control', 'no-store')

  return await res.text()
})