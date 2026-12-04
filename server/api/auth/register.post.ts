/**
 * 网页端注册。
 *
 * 与 App `pages/user/register.vue:userRegister()` 对齐：
 *  - `SProUsers/userRegister` 接受 form 的 `params=JSON.stringify(...)`；
 *  - 字段为 name / mail / password / code / inviteCode；
 *  - 成功条件是 `code=1 && msg="注册成功"`；
 *  - 注册成功后用同一对账号密码走 `SProUsers/userLogin`，再 `fetchMe` 落网页会话。
 *
 * 不在 BFF 里补邮箱验证码、邀请码或图形验证码；这些开关和校验属于上游。
 * 当前 `regConfig.isEmail=0` 时后端本来就不要求邮箱验证码，网页端照实传空。
 */
import { apiPost } from '../../utils/upstream'
import { fetchMe } from '../../utils/auth'
import {
  writeAuthSession,
  clearAuthCookies,
  clearRemember,
  deviceIdOf,
  DEVICE_NAME,
  DEVICE_TYPE
} from '../../utils/session'

const NAME_RE = /^[A-Za-z0-9]+$/
const MAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d`~!@#$%^&*()_+<>?:"{},.\/\\;'[\]]{6,}$/

interface RegisterBody {
  name?: unknown
  mail?: unknown
  password?: unknown
  code?: unknown
  inviteCode?: unknown
}

interface LoginData {
  token?: string
}

export default defineEventHandler(async (event) => {
  const body = (await readBody(event).catch(() => ({}))) as RegisterBody
  const name = String(body.name ?? '').trim()
  const mail = String(body.mail ?? '').trim()
  const password = String(body.password ?? '')
  const code = String(body.code ?? '').trim()
  const inviteCode = String(body.inviteCode ?? '').trim()

  if (!name || !mail || !password) {
    return { code: 0, msg: '账号、邮箱和密码都要填' }
  }
  if (!NAME_RE.test(name)) {
    return { code: 0, msg: '账号只能使用数字和英文字母' }
  }
  if (!MAIL_RE.test(mail)) {
    return { code: 0, msg: '请填写有效的邮箱地址' }
  }
  if (!PASSWORD_RE.test(password)) {
    return { code: 0, msg: '密码至少包含字母和数字，且长度必须大于 5 位' }
  }

  const params: Record<string, string> = { name, mail, password }
  if (code) params.code = code
  if (inviteCode) {
    // App 同时发 registerCode / inviteCode；后端两者都识别，保持同款请求。
    params.inviteCode = inviteCode
    params.registerCode = inviteCode
  }

  const reg = await apiPost<Record<string, unknown>>('/SProUsers/userRegister', {
    params: JSON.stringify(params)
  })
  if (reg.transportError) {
    return { code: 0, msg: '网络开小差了，请稍后再试' }
  }
  if (reg.code !== 1 || reg.msg !== '注册成功') {
    return { code: 0, msg: reg.msg || '注册没有通过' }
  }

  // 新账号不应继承上一个账号的网页会话。
  clearAuthCookies(event)
  clearRemember(event)

  const deviceId = deviceIdOf(event)
  const login = await apiPost<LoginData>('/SProUsers/userLogin', {
    params: JSON.stringify({
      name,
      password,
      deviceId,
      deviceName: DEVICE_NAME,
      deviceType: DEVICE_TYPE
    })
  })

  if (login.transportError || login.code !== 1 || !login.data?.token) {
    return {
      code: 1,
      msg: '注册成功，但自动登录失败，请手动登录',
      loginFailed: true
    }
  }

  const me = await fetchMe(login.data.token)
  if (me.transportError || !me.user) {
    return {
      code: 1,
      msg: '注册成功，但资料读取失败，请手动登录',
      loginFailed: true
    }
  }

  writeAuthSession(event, login.data.token, me.user)
  return { code: 1, msg: '注册成功', user: me.user }
})
