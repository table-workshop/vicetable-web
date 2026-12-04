/**
 * 发送邮箱验证码。
 *
 * App `pages/user/register.vue:RegSendCode()` 用 GET，参数放在
 * `params=JSON.stringify({mail})`，图形验证码放 query.verifyCode。
 * 这里逐项照发，不替用户改接口。
 *
 * 当前生产 `regConfig.isEmail=0`，后端会直接返回「邮箱验证已关闭」；
 * 这是真实配置，不在网页端伪造发送成功。
 */
import { apiGet } from '../../../utils/upstream'

interface SendCodeBody {
  mail?: unknown
  verifyCode?: unknown
}

export default defineEventHandler(async (event) => {
  const body = (await readBody(event).catch(() => ({}))) as SendCodeBody
  const mail = String(body.mail ?? '').trim()
  const verifyCode = String(body.verifyCode ?? '').trim()

  if (!mail) return { code: 0, msg: '请先填写邮箱' }

  const query: Record<string, string> = {
    params: JSON.stringify({ mail })
  }
  if (verifyCode) query.verifyCode = verifyCode

  const res = await apiGet<Record<string, unknown>>('/SProUsers/RegSendCode', query)
  if (res.transportError) {
    return { code: 0, msg: '验证码发送失败，请稍后再试' }
  }

  const msg = res.msg || (res.code === 1 ? '验证码已发送' : '验证码发送失败')
  return {
    code: res.code === 1 ? 1 : 0,
    msg,
    /** 后端要求图形验证码时，前端据此显示对应提示；不代替用户绕过校验。 */
    captchaRequired: /图形验证码|图片验证码/.test(msg)
  }
})
