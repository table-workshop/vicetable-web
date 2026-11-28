/**
 * 网页端登录态的唯一权威实现：cookie 名、签名、读写的全部规则都在这里。
 *
 * 登录态只由服务端读写，客户端不参与判定：
 *  - 凭据是 httpOnly cookie，页面里的 `document.cookie` 根本读不到它，
 *    所以「我是谁」不能靠页面自己去猜，否则客户端导航后立刻失真；
 *  - 用户身份也不从客户端传来的 uid 取值，否则等于把「我是不是管理员」交给客户端自己填。
 *
 *  - `vt_token` → 真正的凭据（httpOnly），只有服务端能拿到，BFF 用它补 token；
 *  - `vt_sess`  → 服务端签名的资料快照（httpOnly），页面靠它知道「我是谁」，
 *                 客户端改不动（HMAC 校验失败就当未登录）；
 *  - `vt_rt`    → 「记住登录」的 rememberToken（httpOnly），用于免密快捷登录；
 *  - `vt_rm`    → 快捷登录卡片要显示的名字/头像（签名，非机密但也不给改）；
 *  - `vt_did`   → 设备号，App 的 `utils/rememberMe.js:getDeviceId` 同款思路。
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'
import type { AuthUser } from '~/types/starpro'

const CK_TOKEN = 'vt_token'
const CK_SESS = 'vt_sess'
export const CK_RT = 'vt_rt'
const CK_RM = 'vt_rm'
const CK_DID = 'vt_did'

const DAY = 60 * 60 * 24

function isSecureRequest(event: H3Event): boolean {
  // 反代给的 https 视为安全；但客户端伪造 `X-Forwarded-Proto: http` 不能把
  // 真 https 请求降级成「不带 Secure」的 cookie（那会让会话在明文 HTTP 上也能被发出去）。
  const forwarded = getHeader(event, 'x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase()
  if (forwarded === 'https') return true
  return getRequestURL(event).protocol === 'https:'
}

function baseCookie(event: H3Event) {
  return {
    path: '/',
    sameSite: 'lax' as const,
    httpOnly: true as const,
    secure: isSecureRequest(event)
  }
}

function secret(): string {
  const value = String(useRuntimeConfig().sessionSecret || '')
  if (!value) throw new Error('NUXT_SESSION_SECRET 未配置')
  return value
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

interface RememberInfo {
  name: string
  avatar: string
  issuedAt: number
}

export function writeAuthSession(
  event: H3Event,
  token: string,
  user: AuthUser,
  opts: { rememberToken?: string; rememberInfo?: RememberInfo } = {}
) {
  setCookie(event, CK_TOKEN, token, { ...baseCookie(event), maxAge: 30 * DAY })
  setCookie(event, CK_SESS, seal(user), { ...baseCookie(event), maxAge: 7 * DAY })
  if (opts.rememberToken) {
    setCookie(event, CK_RT, opts.rememberToken, { ...baseCookie(event), maxAge: 30 * DAY })
    if (opts.rememberInfo) {
      setCookie(event, CK_RM, seal(opts.rememberInfo), { ...baseCookie(event), maxAge: 30 * DAY })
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
export function readRememberInfo(event: H3Event): RememberInfo | null {
  if (!getCookie(event, CK_RT)) return null
  const info = unseal<RememberInfo>(getCookie(event, CK_RM))
  if (!info || !Number.isFinite(info.issuedAt)) return null
  return info
}

/** 设备号只在登录/免密登录这两个「要写会话」的时刻落地，所以直接写 cookie。 */
export function deviceIdOf(event: H3Event): string {
  const existing = getCookie(event, CK_DID) || ''
  const did = existing || 'web-' + Math.random().toString(36).slice(2, 10)
  setCookie(event, CK_DID, did, { ...baseCookie(event), maxAge: 365 * DAY })
  return did
}

/** App 的 deviceName 取设备型号，网页端固定 Web */
export const DEVICE_NAME = 'Web'
export const DEVICE_TYPE = 'web'
