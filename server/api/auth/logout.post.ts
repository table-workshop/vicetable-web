/**
 * 退出登录。
 *
 * 两步：先让后端把这个 token 作废（`SProUsers/signOut`，App `utils/api.js:signOut` 同款），
 * 再清掉本地四个 cookie。
 *
 * 注意：这里用 POST 而不是 GET —— 上游的 `signOut(String token)` 走 POST 表单才稳，
 * GET 时 token 落在 body 里会被丢掉（实测：GET 回「用户未登录或Token验证失败」，
 * POST 回「退出成功」）。清 cookie 无论上游成功与否都要做，否则用户会卡在「退不出去」。
 */
import { apiPost } from '../../utils/upstream'
import { clearAuthCookies, readAuthSession } from '../../utils/session'

export default defineEventHandler(async (event) => {
  const { token } = readAuthSession(event)

  let upstream: { code?: number; msg?: string } = { code: 0, msg: '' }
  if (token) {
    upstream = await apiPost('/SProUsers/signOut', { token })
  }

  clearAuthCookies(event)
  // 「记住登录」不清：用户主动退出多半只是换号，下次进来还能一键登回来。
  // 真正要清的是「退出并忘记」，交给 /api/auth/forget。
  return { code: 1, msg: upstream.msg || '已经退出' }
})
