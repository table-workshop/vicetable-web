/**
 * 领奖/签到：`{ kind, taskKey?, sectionId? }` -> 上游对应接口，`claimSign` 在服务端算。
 * 三种动作的 upstream 路径不同，参数也各取所需，所以按 kind 分派而不是做成通用代理。
 */
import { CLAIM_KINDS, claimSign, type ClaimKind } from '../utils/claim'
import { readAuthSession } from '../utils/session'

interface Body {
  kind?: string
  taskKey?: string
  sectionId?: number | string
}

export default defineEventHandler(async (event) => {
  const { token, user } = readAuthSession(event)
  if (!token || !user) {
    setResponseStatus(event, 401)
    return { code: 0, msg: '请先登录' }
  }

  const body = (await readBody(event).catch(() => null)) as Body | null
  const kind = String(body?.kind || '') as ClaimKind
  if (!CLAIM_KINDS.includes(kind)) {
    setResponseStatus(event, 400)
    return { code: 0, msg: '未知的领取类型' }
  }

  const actionKey = kind === 'taskClaim' ? String(body?.taskKey || '') : kind === 'signin' ? 'signin' : 'section_signin'
  if (!actionKey) {
    setResponseStatus(event, 400)
    return { code: 0, msg: '缺少任务标识' }
  }

  const sign = claimSign(Number(user.uid), actionKey)

  if (kind === 'signin') {
    return apiPost('/task/signin', { token, ...sign })
  }
  if (kind === 'sectionSignin') {
    const sectionId = Number(body?.sectionId || 0)
    if (!sectionId) {
      setResponseStatus(event, 400)
      return { code: 0, msg: '缺少圈子' }
    }
    return apiPost('/task/sectionSignin', { token, sectionId, ...sign })
  }
  return apiPost('/task/taskClaim', { token, taskKey: actionKey, ...sign })
})