/**
 * 网页端唯一登录态出口。布局、导航、每个页面都经 useAuth() 读这里的结果，
 * 不再各自去 `useCookie('vt_token')`（httpOnly，浏览器读不到，必然失真）。
 *
 * 返回：
 *   { logged, user, remember }
 *   - logged  false 时 user 为 null；
 *   - remember 是「记住登录」卡片要的 { name, avatar }，只有真的选了记住才有。
 *
 * 刷新策略：快照 vt_sess 里带 iat，超过 SNAPSHOT_TTL 秒或显式 ?fresh=1 就回源
 * `SProUsers/userStatus` 重新拉一份；网络/超时只返回 stale，不清 cookie；
 * 只有明确的业务失败（token 失效/被封禁）才清干净 cookie。
 */
import { fetchMe } from '../../utils/auth'
import {
  clearAuthCookies,
  readRememberInfo,
  readAuthSession,
  writeAuthSession
} from '../../utils/session'

const SNAPSHOT_TTL = 300

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const wantFresh = String(query.fresh ?? '') === '1'

  const { token, user } = readAuthSession(event)
  const remember = readRememberInfo(event)

  if (!token) {
    return { logged: false, user: null, remember }
  }

  const now = Math.floor(Date.now() / 1000)
  const stale = !user || wantFresh || now - (user.iat || 0) > SNAPSHOT_TTL

  if (!stale && user) {
    return { logged: true, user, remember }
  }

  const fresh = await fetchMe(token)
  if (fresh.transportError) {
    // 网络抖动不等于 token 失效：保留 cookie，有快照就先继续用
    return { logged: Boolean(user), user, remember, stale: true }
  }
  if (!fresh.user) {
    clearAuthCookies(event)
    return { logged: false, user: null, remember, expired: true }
  }

  writeAuthSession(event, token, fresh.user)
  return { logged: true, user: fresh.user, remember }
})
