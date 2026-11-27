/**
 * 退出登录。
 *
 * 两步：先让后端把这个 token 作废（`SProUsers/signOut`），再清本地 token/快照。
 * 主动退出保留「记住登录」记录（与 App `utils/rememberMe.js` 的语义一致）；
 * 要连记录一起清，走 /api/auth/forget。
 *
 * 上游失败也清本地：否则用户会卡在「退不出去」。signOut 的请求方式由后端契约决定，
 * 这里固定用 POST 表单。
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
