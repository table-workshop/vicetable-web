/**
 * 上游接口的唯一出口。
 *
 * 后端按 Host 头做域名授权，所以 Host 必须与 API 提供方登记的域名一致。
 * 默认值是当前站点使用的 gtaapi.tbwork.cn；其他部署通过
 * `NUXT_API_HOST` / `NUXT_API_ORIGIN` 指向自己获授权的 API。
 *
 * 两种取数姿势：
 *  - 服务端内部（SSR、路由）直连：用这里的 `apiGet` / `apiPost`；
 *  - 浏览器侧：走 `server/api/[...path].ts` 的同源反代，token 由反代补。
 */

const DEFAULT_API_HOST = 'gtaapi.tbwork.cn'
const DEFAULT_API_ORIGIN = `https://${DEFAULT_API_HOST}`

function env(name: string): string {
  return String(process.env[name] || '').trim()
}

function normalizeHost(raw: string): string {
  return raw
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .trim()
}

function normalizeOrigin(raw: string): string {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return ''
    return url.origin
  } catch {
    return ''
  }
}

const configuredHost = normalizeHost(env('NUXT_API_HOST'))
const configuredOrigin = normalizeOrigin(env('NUXT_API_ORIGIN'))

export const API_ORIGIN =
  configuredOrigin || (configuredHost ? `https://${configuredHost}` : DEFAULT_API_ORIGIN)
export const API_HOST = configuredHost || new URL(API_ORIGIN).host

/** 后端统一响应外壳（不同接口字段随意，这里只声明到处都会读的那几个） */
interface UpstreamResult<T = Record<string, unknown>> {
  code?: number
  msg?: string
  data?: T
  total?: number
  count?: number
  /** 网络/超时/5xx/非 JSON：调用方不得据此判定 token 失效 */
  transportError?: true
}

const ACCEPT = 'application/json, text/plain, */*'
const TIMEOUT_MS = 9000

function transportFailure<T>(): UpstreamResult<T> {
  return { code: 0, msg: '网络开小差了哦', transportError: true }
}

async function readJson<T>(res: Response): Promise<UpstreamResult<T>> {
  if (res.status >= 500) return transportFailure<T>()
  try {
    return (await res.json()) as UpstreamResult<T>
  } catch {
    return transportFailure<T>()
  }
}

/** 上游 GET：参数走 query（App 的 uni.request 在 GET 时也是这样发的） */
export async function apiGet<T = Record<string, unknown>>(
  path: string,
  params: Record<string, unknown> = {}
): Promise<UpstreamResult<T>> {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue
    q.set(k, String(v))
  }
  const qs = q.toString()
  try {
    const res = await fetch(`${API_ORIGIN}${path}${qs ? `?${qs}` : ''}`, {
      headers: { host: API_HOST, accept: ACCEPT },
      signal: AbortSignal.timeout(TIMEOUT_MS)
    })
    return await readJson<T>(res)
  } catch {
    return transportFailure<T>()
  }
}

/** 上游 POST：form-urlencoded（后端只认这个） */
export async function apiPost<T = Record<string, unknown>>(
  path: string,
  form: Record<string, unknown> = {}
): Promise<UpstreamResult<T>> {
  const body = new URLSearchParams()
  for (const [k, v] of Object.entries(form)) {
    if (v === undefined || v === null) continue
    body.set(k, typeof v === 'string' ? v : JSON.stringify(v))
  }
  try {
    const res = await fetch(`${API_ORIGIN}${path}`, {
      method: 'POST',
      headers: { host: API_HOST, accept: ACCEPT, 'content-type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    })
    return await readJson<T>(res)
  } catch {
    return transportFailure<T>()
  }
}
