/**
 * 注册开关。
 *
 * App 的 `regConfig()` 读的是旧接口 `systemStarPro/app`，而那个接口在当前部署
 * 永远返回「应用不存在或密钥错误」（见 web/_analysis/API_ISSUES.md #8）。
 * 网页端不复制这个坏调用，改用公开的 `SProUsers/regConfig`。
 *
 * 只返回后端真实给出的三个开关，不在这里猜 verifyLevel：
 * `regConfig` 本身不返回它，猜一个 0/1 都会把注册流程带偏。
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
