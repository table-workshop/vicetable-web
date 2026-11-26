/**
 * 网页端登录态的唯一权威实现。
 *
 * 登录态只由服务端读写，客户端不参与判定：
 *  - 凭据是 httpOnly cookie，页面里的 `document.cookie` 根本读不到它，
 *    所以「我是谁」不能靠页面自己去猜，否则客户端导航后立刻失真；
 *  - 用户身份也不从客户端传来的 uid 取值，否则等于把「我是不是管理员」交给客户端自己填。
 *  - `vt_token`    → 真正的凭据（httpOnly），只有服务端能拿到，BFF 用它补 token；
 *  - `vt_sess`     → 服务端签名的资料快照（httpOnly），页面靠它知道「我是谁」，
 *                    客户端改不动（HMAC 校验失败就当未登录）；
 *  - `vt_rt`       → 「记住登录」的 rememberToken（httpOnly），用于免密快捷登录；
 *  - `vt_rm`       → 快捷登录卡片要显示的名字/头像（签名，非机密但也不给改）；
 *  - `vt_did`      → 设备号，App 的 utils/rememberMe.js:getDeviceId 同款思路。
 *
 * 上游接口全部直连 https://gtaapi.tbwork.cn，Host 头必须钉成该域名（后端按域名授权）。
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'
import type { AuthUser } from '~/types/starpro'

export const API_HOST = 'gtaapi.tbwork.cn'
export const API_ORIGIN = `https://${API_HOST}`

export const CK_TOKEN = 'vt_token'
export const CK_SESS = 'vt_sess'
export const CK_RT = 'vt_rt'
export const CK_RM = 'vt_rm'
export const CK_DID = 'vt_did'

const DAY = 60 * 60 * 24

export interface UpstreamResult<T = Record<string, unknown>> {
  code?: number
  msg?: string
  data?: T
  total?: number
  count?: number
}

function secret(): string {
  const cfg = useRuntimeConfig()
  return String((cfg as { sessionSecret?: string }).sessionSecret || 'vicetable-local-secret')
}

function mac(payload: string): string {
  return createHmac('sha256', secret()).update(payload).digest('base64url')
}

/** 把任意对象签成 `<base64url>.<hmac>`，客户端能看不能改 */
function seal(obj: unknown): string {
  const body = Buffer.from(JSON.stringify(obj), 'utf-8').toString('base64url')
  return `${body}.${mac(body)}`
}

function unseal<T>(raw?: string | null): T | null {
  if (!raw) return null
  const dot = raw.lastIndexOf('.')
  if (dot <= 0) return null
  const body = raw.slice(0, dot)
  const sig = raw.slice(dot + 1)
  const want = mac(body)
  if (sig.length !== want.length) return null
  try {
    if (!timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null
    return JSON.parse(Buffer.from(body, 'base64url').toString('utf-8')) as T
  } catch {
    return null
  }
}

/** 上游 GET：参数走 query（App 的 uni.request 在 GET 时也是这样发的） */
async function apiGet<T = Record<string, unknown>>(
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
      headers: { host: API_HOST, accept: 'application/json, text/plain, */*' },
      signal: AbortSignal.timeout(9000)
    })
    const text = await res.text()
    return JSON.parse(text) as UpstreamResult<T>
  } catch {
    return { code: 0, msg: '网络开小差了哦' }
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
      headers: {
        host: API_HOST,
        accept: 'application/json, text/plain, */*',
        'content-type': 'application/x-www-form-urlencoded'
      },
      body: body.toString(),
      signal: AbortSignal.timeout(9000)
    })
    const text = await res.text()
    return JSON.parse(text) as UpstreamResult<T>
  } catch {
    return { code: 0, msg: '网络开小差了哦' }
  }
}

/** 唯一可信的「我是谁」来源：SProUsers/userStatus（带 token 走 GET query） */
export async function fetchMe(token: string): Promise<AuthUser | null> {
  if (!token) return null
  const res = await apiGet<Record<string, unknown>>('/SProUsers/userStatus', { token })
  if (res.code !== 1 || !res.data) return null
  const d = res.data
  return {
    uid: Number(d.uid ?? 0),
    name: String(d.name ?? ''),
    screenName: String(d.screenName ?? d.name ?? ''),
    avatar: String(d.avatar ?? ''),
    groupKey: String(d.groupKey ?? ''),
    isvip: Number(d.isvip ?? 0) || 0,
    vip: Number(d.vip ?? 0) || 0,
    experience: Number(d.experience ?? 0) || 0,
    assets: Number(d.assets ?? 0) || 0,
    fanNum: Number(d.fanNum ?? 0) || 0,
    followNum: Number(d.followNum ?? 0) || 0,
    bantime: Number(d.bantime ?? 0) || 0,
    iat: Math.floor(Date.now() / 1000)
  }
}

const baseCookie = {
  path: '/',
  sameSite: 'lax' as const,
  httpOnly: true as const,
  secure: true as const
}

export function writeAuthSession(
  event: H3Event,
  token: string,
  user: AuthUser,
  opts: { rememberToken?: string; rememberInfo?: { name: string; avatar: string } } = {}
) {
  setCookie(event, CK_TOKEN, token, { ...baseCookie, maxAge: 30 * DAY })
  setCookie(event, CK_SESS, seal(user), { ...baseCookie, maxAge: 7 * DAY })
  if (opts.rememberToken) {
    setCookie(event, CK_RT, opts.rememberToken, { ...baseCookie, maxAge: 30 * DAY })
    if (opts.rememberInfo) {
      setCookie(event, CK_RM, seal(opts.rememberInfo), { ...baseCookie, maxAge: 30 * DAY })
    }
  }
}

export function readAuthSession(event: H3Event): {
  token: string
  user: AuthUser | null
} {
  const token = getCookie(event, CK_TOKEN) || ''
  const user = unseal<AuthUser>(getCookie(event, CK_SESS))
  if (!token || !user || !user.uid) return { token, user: null }
  return { token, user }
}

export function clearAuthCookies(event: H3Event) {
  for (const name of [CK_TOKEN, CK_SESS]) {
    deleteCookie(event, name, { path: '/' })
  }
}

export function clearRemember(event: H3Event) {
  for (const name of [CK_RT, CK_RM]) {
    deleteCookie(event, name, { path: '/' })
  }
}

/** 签名过的「上次登录的是谁」，只用来画快捷登录卡片，不含任何凭据 */
export function readRememberInfo(event: H3Event): { name: string; avatar: string } | null {
  if (!getCookie(event, CK_RT)) return null
  return unseal<{ name: string; avatar: string }>(getCookie(event, CK_RM))
}

export function deviceIdOf(event: H3Event, set: boolean): string {
  let did = getCookie(event, CK_DID) || ''
  if (!did) {
    did = 'web-' + Math.random().toString(36).slice(2, 10)
  }
  if (set) setCookie(event, CK_DID, did, { ...baseCookie, maxAge: 365 * DAY })
  return did
}

/** App 的 deviceName 取设备型号，网页端固定 Web */
export const DEVICE_NAME = 'Web'
export const DEVICE_TYPE = 'web'
