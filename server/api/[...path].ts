/**
 * 同源 BFF 反代：/api/** -> 安装时配置的 API Origin
 * 作用有三：
 *  1) 把 Host 头钉死成安装时配置的 API 域名，过掉后端的域名授权校验；
 *  2) token 收在 httpOnly cookie（vt_token）里，由服务端补齐 token 参数，浏览器拿不到明文 token；
 *  3) 统一 no-store，避免 CDN 缓存个性化数据。
 */
import { restorePostListMentions } from '../utils/mentionSummary'
import { redactPostRows } from '../utils/lockedContent'

const MAX_BODY_BYTES = 1024 * 1024
const ALLOWED_METHODS = new Set(['GET', 'POST'])

/** 后台那套接口有四种传参姿势，token 分别落在 query / params JSON / form 字段里 */
function withTokenInParams(json: string | undefined, token: string): string {
  if (!json) return ''
  let obj: unknown
  try {
    obj = JSON.parse(json)
  } catch {
    return ''
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return ''
  if (token) (obj as Record<string, unknown>).token = token
  else delete (obj as Record<string, unknown>).token
  return JSON.stringify(obj)
}

function safePath(raw: string): string {
  const segments = raw.split('/').filter(Boolean)
  if (!segments.length || segments.some((s) => s === '.' || s === '..')) return ''
  return segments.map(encodeURIComponent).join('/')
}

export default defineEventHandler(async (event) => {
  const method = event.method.toUpperCase()
  if (!ALLOWED_METHODS.has(method)) {
    setResponseStatus(event, 405)
    return { code: 0, msg: 'Method Not Allowed' }
  }

  const path = safePath(getRouterParam(event, 'path') || '')
  if (!path) {
    setResponseStatus(event, 400)
    return { code: 0, msg: 'Bad Request' }
  }
  if (!API_CONFIGURED) {
    setResponseStatus(event, 503)
    return { code: 0, msg: '服务端未配置 API 域名（NUXT_API_HOST）' }
  }

  const url = getRequestURL(event)
  const token = getCookie(event, 'vt_token') || ''
  const headers = new Headers()
  headers.set('host', API_HOST)
  headers.set('accept', 'application/json, text/plain, */*')

  const q = new URLSearchParams(url.searchParams)
  q.delete('token')
  if (method === 'GET' && token) q.set('token', token)
  const qs = q.toString()
  const search = qs ? `?${qs}` : ''
  let body: BodyInit | undefined

  if (method === 'POST') {
    const incomingType = (getHeader(event, 'content-type') || '').toLowerCase()
    if (!incomingType.includes('application/x-www-form-urlencoded')) {
      setResponseStatus(event, 415)
      return { code: 0, msg: 'Unsupported Media Type' }
    }
    const declared = Number(getHeader(event, 'content-length') || 0)
    if (declared > MAX_BODY_BYTES) {
      setResponseStatus(event, 413)
      return { code: 0, msg: 'Payload Too Large' }
    }
    const raw = ((await readRawBody(event, 'utf-8')) || '') as string
    if (Buffer.byteLength(raw, 'utf-8') > MAX_BODY_BYTES) {
      setResponseStatus(event, 413)
      return { code: 0, msg: 'Payload Too Large' }
    }
    const form = new URLSearchParams(raw)
    form.delete('token')
    if (form.has('params')) {
      const filled = withTokenInParams(form.get('params') || undefined, token)
      if (!filled) {
        setResponseStatus(event, 400)
        return { code: 0, msg: 'Bad Request' }
      }
      form.set('params', filled)
    }
    // 两种姿势并存：多数接口从 params JSON 里读 token，商品/授权那批把 token 当独立的表单字段
    // （App `pages/edit/addshop.vue:700` 与 `pages/manage/grantBlueV.vue:155` 都是这么发的），
    // 所以带了 params 也照样补一个顶层 token，后端各自读各自那份。
    if (token) form.set('token', token)
    body = form.toString()
    headers.set('content-type', 'application/x-www-form-urlencoded')
  }

  try {
    const res = await fetch(`${API_ORIGIN}/${path}${search}`, {
      method,
      headers,
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(15000)
    })

    setResponseStatus(event, res.status)
    const type = (res.headers.get('content-type') || '').toLowerCase()
    setHeader(event, 'content-type', type.includes('json') ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8')
    setHeader(event, 'cache-control', 'no-store')
    setHeader(event, 'x-content-type-options', 'nosniff')

    const text = await res.text()
    if (path === 'SProForum/postList' && type.includes('json')) {
      try {
        const payload = JSON.parse(text) as unknown
        redactPostRows(payload)
        restorePostListMentions(payload)
        return JSON.stringify(payload)
      } catch {
        return text
      }
    }
    return text
  } catch {
    setResponseStatus(event, 502)
    setHeader(event, 'cache-control', 'no-store')
    return { code: 0, msg: '上游暂时不可达' }
  }
})