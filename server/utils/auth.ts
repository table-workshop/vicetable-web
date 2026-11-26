/**
 * 「我是谁」的唯一可信来源：上游 `SProUsers/userStatus` 带 token 查一次再映射成 `AuthUser`。
 * cookie 与签名的规则在 `server/utils/session.ts`，上游取数在 `server/utils/upstream.ts`。
 */
import type { AuthUser } from '~/types/starpro'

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
