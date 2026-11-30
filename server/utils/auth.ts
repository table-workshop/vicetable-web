/**
 * 「我是谁」的唯一可信来源：上游 `SProUsers/userStatus` 带 token 查一次再映射成 `AuthUser`。
 * cookie 与签名的规则在 `server/utils/session.ts`，上游取数在 `server/utils/upstream.ts`。
 */
import type { AuthUser } from '~/types/starpro'

interface FetchMeResult {
  user: AuthUser | null
  /** 网络/超时/5xx/非 JSON：不能据此清掉登录 cookie */
  transportError: boolean
}

export async function fetchMe(token: string): Promise<FetchMeResult> {
  if (!token) return { user: null, transportError: false }
  const res = await apiGet<Record<string, unknown>>('/SProUsers/userStatus', { token })
  if (res.transportError) return { user: null, transportError: true }
  if (res.code !== 1 || !res.data) return { user: null, transportError: false }
  const d = res.data
  const uid = Number(d.uid ?? 0)
  if (!uid) return { user: null, transportError: false }
  /** userStatus 不返回蓝V字段，认证信息只在 userInfo 里（App 同样补查一次） */
  const detail = await apiGet<Record<string, unknown>>('/SProUsers/userInfo', { key: uid })
  const info = detail.code === 1 && detail.data ? detail.data : null
  return {
    user: {
      uid,
      name: String(d.name ?? ''),
      screenName: String(d.screenName ?? d.name ?? ''),
      avatar: String(d.avatar ?? ''),
      groupKey: String(d.groupKey ?? ''),
      isvip: Number(d.isvip ?? 0) || 0,
      vip: Number(d.vip ?? 0) || 0,
      experience: Number(d.experience ?? 0) || 0,
      lvrz: Number(info?.lvrz ?? d.lvrz ?? 0) || 0,
      lvrzName: String(info?.lvrzName ?? d.lvrzName ?? ''),
      assets: Number(d.assets ?? 0) || 0,
      fanNum: Number(d.fanNum ?? 0) || 0,
      followNum: Number(d.followNum ?? 0) || 0,
      bantime: Number(d.bantime ?? 0) || 0,
      iat: Math.floor(Date.now() / 1000)
    },
    transportError: false
  }
}