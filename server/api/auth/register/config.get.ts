/**
 * 注册开关。
 *
 * 注册开关只取公开的 `SProUsers/regConfig`，并原样返回后端给出的三个开关；
 * 该接口不返回 `verifyLevel`，不能猜测默认值。
 */
import { apiGet } from '../../../utils/upstream'

interface RegisterConfigData {
  isEmail?: unknown
  isInvite?: unknown
  isPhone?: unknown
}

function flag(value: unknown): 0 | 1 {
  return Number(value) === 1 ? 1 : 0
}

export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'no-store')

  const res = await apiGet<RegisterConfigData>('/SProUsers/regConfig')
  if (res.transportError) {
    return { code: 0, msg: '注册配置读取失败，请稍后再试' }
  }
  if (res.code !== 1 || !res.data) {
    return { code: 0, msg: res.msg || '注册配置读取失败，请稍后再试' }
  }

  return {
    code: 1,
    data: {
      isEmail: flag(res.data.isEmail),
      isInvite: flag(res.data.isInvite),
      isPhone: flag(res.data.isPhone)
    }
  }
})
