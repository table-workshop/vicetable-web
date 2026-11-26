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
 * 第 2 步是关键：App 依赖登录响应里的 `group`/`isvip`/`experience`，
 * 而网页端各页面需要的是 `groupKey`/`assets`/`fanNum` 等 userStatus 才有的字段，
 * 两者差一层映射，不如登录当场就问清楚。
 */
import { apiPost } from '../../utils/upstream'
import { fetchMe } from '../../utils/auth'
import { writeAuthSession, deviceIdOf, DEVICE_NAME, DEVICE_TYPE } from '../../utils/session'
import type { AuthUser } from '~/types/starpro'

interface LoginData {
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

  // userStatus 万一抽风也不能把人挡在门外：退化成用登录响应拼一份最小快照，
  // 下一次任何请求都会用 vt_token 重新回源纠正。
  const snapshot: AuthUser = me ?? {
    uid: Number(res.data.uid ?? 0),
    name: String(res.data.name ?? name),
    screenName: String(res.data.screenName ?? res.data.name ?? name),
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
    rememberToken: remember ? res.data.rememberToken : undefined,
    rememberInfo: remember
      ? { name: snapshot.screenName || snapshot.name, avatar: snapshot.avatar }
      : undefined
  })

  return {
    code: 1,
    msg: res.msg || '登录成功',
    user: snapshot,
    // 让前端知道「记住」到底成没成（后端没回 rememberToken 就是没记住）
    remembered: Boolean(remember && res.data.rememberToken)
  }
})
