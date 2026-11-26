/**
 * 「记住登录」相关两个动作。
 *
 * POST /api/auth/remember  → 用 vt_rt 里的 rememberToken 免密登回来
 *                            （App `pages/user/login.vue:loginWithSavedExec` 同款：
 *                             POST `SProUsers/autoLogin`，body 是 rememberToken + params{deviceId}）
 * POST /api/auth/forget    → 退出并忘掉这台设备（清 vt_rt / vt_rm）
 */
import { apiPost } from '../../utils/upstream'
import { fetchMe } from '../../utils/auth'
import {
  clearRemember,
  clearAuthCookies,
  deviceIdOf,
  readAuthSession,
  writeAuthSession,
  CK_RT,
  DEVICE_NAME,
  DEVICE_TYPE
} from '../../utils/session'
import type { AuthUser } from '~/types/starpro'

interface AutoLoginData {
  token?: string
  uid?: number
  name?: string
  screenName?: string
  avatar?: string
  group?: string
  isvip?: number
  vip?: number
  experience?: number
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
  if (!rememberToken) {
    return { code: 0, msg: '这台设备没有可用的登录记录' }
  }

  const deviceId = deviceIdOf(event, true)
  const res = await apiPost<AutoLoginData>('/SProUsers/autoLogin', {
    rememberToken,
    params: JSON.stringify({ deviceId, deviceName: DEVICE_NAME, deviceType: DEVICE_TYPE })
  })

  if (res.code !== 1 || !res.data?.token) {
    clearRemember(event)
    return { code: 0, msg: res.msg || '记住登录已失效，请重新登录' }
  }

  const token = res.data.token
  const me = await fetchMe(token)
  const snapshot: AuthUser = me ?? {
    uid: Number(res.data.uid ?? 0),
    name: String(res.data.name ?? ''),
    screenName: String(res.data.screenName ?? res.data.name ?? ''),
    avatar: String(res.data.avatar ?? ''),
    groupKey: String(res.data.group ?? ''),
    isvip: Number(res.data.isvip ?? 0) || 0,
    vip: Number(res.data.vip ?? 0) || 0,
    experience: Number(res.data.experience ?? 0) || 0,
    assets: 0,
    fanNum: 0,
    followNum: 0,
    bantime: 0,
    iat: Math.floor(Date.now() / 1000)
  }

  writeAuthSession(event, token, snapshot, {
    rememberToken: res.data.rememberToken || rememberToken,
    rememberInfo: { name: snapshot.screenName || snapshot.name, avatar: snapshot.avatar }
  })

  return { code: 1, msg: res.msg || '登录成功', user: snapshot }
})
