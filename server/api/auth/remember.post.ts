/**
 * 「记住登录」相关两个动作。
 *
 * POST /api/auth/remember { action: 'remember' | 'forget' }：
 *  - `remember`（默认）→ 用 vt_rt 里的 rememberToken 免密登回来
 *    （App `pages/user/login.vue:loginWithSavedExec` 同款：
 *     POST `SProUsers/autoLogin`，body 是 rememberToken + params{deviceId}）
 *  - `forget` → 退出并忘掉这台设备（清 vt_rt / vt_rm）
 */
import { apiPost } from '../../utils/upstream'
import { fetchMe } from '../../utils/auth'
import {
  clearRemember,
  clearAuthCookies,
  deviceIdOf,
  readAuthSession,
  readRememberInfo,
  writeAuthSession,
  CK_RT,
  DEVICE_NAME,
  DEVICE_TYPE
} from '../../utils/session'

const REMEMBER_SECONDS = 30 * 24 * 60 * 60

interface AutoLoginData {
  token?: string
  rememberToken?: string
}

export default defineEventHandler(async (event) => {
  const body = (await readBody(event).catch(() => ({}))) as { action?: string }
  const action = String(body?.action ?? 'remember')

  if (action === 'forget') {
    const { token } = readAuthSession(event)
    if (token) await apiPost('/SProUsers/signOut', { token })
    clearAuthCookies(event)
    clearRemember(event)
    return { code: 1, msg: '已经退出，这台设备不再记住' }
  }

  const rememberToken = getCookie(event, CK_RT) || ''
  const info = readRememberInfo(event)
  if (!rememberToken || !info) {
    clearRemember(event)
    return { code: 0, msg: '这台设备没有可用的登录记录' }
  }

  const now = Math.floor(Date.now() / 1000)
  if (now - info.issuedAt > REMEMBER_SECONDS) {
    clearRemember(event)
    return { code: 0, msg: '记住登录已过期，请重新登录' }
  }

  const deviceId = deviceIdOf(event)
  const res = await apiPost<AutoLoginData>('/SProUsers/autoLogin', {
    rememberToken,
    params: JSON.stringify({ deviceId, deviceName: DEVICE_NAME, deviceType: DEVICE_TYPE })
  })

  if (res.transportError) {
    return { code: 0, msg: '网络开小差了，请重试' }
  }
  if (res.code !== 1 || !res.data?.token) {
    clearRemember(event)
    return { code: 0, msg: res.msg || '记住登录已失效，请重新登录' }
  }

  const token = res.data.token
  const me = await fetchMe(token)
  if (me.transportError) {
    return { code: 0, msg: '网络开小差了，请重试' }
  }
  if (!me.user) {
    clearRemember(event)
    return { code: 0, msg: '记住登录已失效，请重新登录' }
  }

  writeAuthSession(event, token, me.user, {
    // 上游有时不回新的 rememberToken：那就沿用手里这张，别让 cookie 断供（否则下次免密直接失效）
    rememberToken: res.data.rememberToken || rememberToken,
    rememberInfo: { name: me.user.screenName || me.user.name, avatar: me.user.avatar, issuedAt: info.issuedAt }
  })

  return { code: 1, msg: res.msg || '登录成功', user: me.user }
})