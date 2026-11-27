/**
 * 密码登录。
 *
 * 与 App `pages/user/login.vue:login()` 逐项对齐：
 *  - 请求体是 form 的 `params=JSON.stringify({name,password,deviceId,deviceName,deviceType})`；
 *  - `remember` 勾上时补 `remember: 1`，后端会回 `rememberToken`（30 天）；
 *  - 只删 undefined / '' / null，不删 0（App `removeObjectEmptyKey` 同款语义，这里天然满足）。
 *
 * 区别只在落地方式：token 不交给浏览器，而是
 *  1) 存进 httpOnly `vt_token`（BFF 用它给每个请求补 token）；
 *  2) 立刻用 token 回源 `SProUsers/userStatus` 拉一份权威资料，签进 `vt_sess`。
 *
 * 第 2 步失败就按登录失败处理：不写假快照，也不把 token 交给浏览器。
 */
import { apiPost } from '../../utils/upstream'
import { fetchMe } from '../../utils/auth'
import { writeAuthSession, clearRemember, deviceIdOf, DEVICE_NAME, DEVICE_TYPE } from '../../utils/session'

interface LoginData {
  token?: string
  rememberToken?: string
}

export default defineEventHandler(async (event) => {
  const body = (await readBody(event).catch(() => ({}))) as {
    name?: string
    password?: string
    remember?: boolean | number | string
  }

  const name = String(body?.name ?? '').trim()
  const password = String(body?.password ?? '')
  const remember = body?.remember === true || body?.remember === 1 || body?.remember === '1'

  if (!name || !password) {
    return { code: 0, msg: '账号和密码都要填' }
  }

  const deviceId = deviceIdOf(event, true)
  const params: Record<string, string | number> = {
    name,
    password,
    deviceId,
    deviceName: DEVICE_NAME,
    deviceType: DEVICE_TYPE
  }
  if (remember) params.remember = 1

  const res = await apiPost<LoginData>('/SProUsers/userLogin', {
    params: JSON.stringify(params)
  })

  if (res.code !== 1 || !res.data?.token) {
    return { code: 0, msg: res.msg || '登录没有通过' }
  }

  const token = res.data.token
  const me = await fetchMe(token)
  if (me.transportError) {
    return { code: 0, msg: '登录成功但资料读取失败，请重试' }
  }
  if (!me.user) {
    return { code: 0, msg: res.msg || '登录没有通过' }
  }

  const rememberToken = remember ? res.data.rememberToken : ''
  if (!rememberToken) clearRemember(event)
  writeAuthSession(event, token, me.user, {
    rememberToken,
    rememberInfo: rememberToken
      ? { name: me.user.screenName || me.user.name, avatar: me.user.avatar, issuedAt: Math.floor(Date.now() / 1000) }
      : undefined
  })

  return {
    code: 1,
    msg: res.msg || '登录成功',
    user: me.user,
    remembered: Boolean(rememberToken)
  }
})