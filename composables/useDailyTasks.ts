/**
 * 任务中心：`task/list` 取分组、`invite/myCode` 判邀请开关，领取走 `/api/sign`（签名由服务端算）。
 *
 * 判定与文案照 App `pages/user/task.vue`：
 *  - 可领（manual + 有可领次数）的任务提到顶部「待领取」组；
 *  - 同一组内可领优先，再按接口顺序（`_homeOrder` → `sort` → taskKey）；
 *  - 按钮六种态（领取 / 去完成 / 已完成 / 已领取 / 进行中 / 未完成）与 `btnText` 一一对应。
 */
import type { StarRewardItem, StarTask, StarTaskGroup } from '~/types/starpro'
import { levelOf } from '~/utils/formatApp'
import { webPathOfJump } from '~/utils/taskJump'

export interface TaskButton {
  label: string
  /** claim 领取 / jump 去完成 / off 不可点 */
  kind: 'claim' | 'jump' | 'off'
  /** jump 的网页路由；App 有而网页没有的页面为空 */
  to?: string | null
  /** off 时的原因，给 `title` 用 */
  hint?: string
}

export function taskStatusOf(task?: StarTask | null): string {
  return String(task?.status ?? '').toLowerCase()
}

export function isInviteTask(task?: StarTask | null): boolean {
  return task?.taskKey === 'invite_code_fill'
}

export function isManualClaim(task?: StarTask | null): boolean {
  return String(task?.claimMode ?? '').toLowerCase() === 'manual'
}

export function isAutoClaim(task?: StarTask | null): boolean {
  return String(task?.claimMode ?? '').toLowerCase() === 'auto'
}

/** 可领次数：普通任务按 progress - claimedCount，邀请任务只信 claimableCount */
export function claimableCountOf(task?: StarTask | null): number {
  if (!task) return 0
  const status = taskStatusOf(task)
  if (status === 'locked') return 0
  const api = task.claimableCount == null || task.claimableCount === '' ? null : Math.max(0, Number(task.claimableCount) || 0)

  if (isInviteTask(task)) {
    if (status === 'claimable') return Math.max(api ?? 0, 1)
    return api ?? 0
  }
  if (status === 'finished' || status === 'claimed') return api ?? 0
  const derived = Math.max(0, (Number(task.progress) || 0) - (Number(task.claimedCount) || 0))
  return api == null ? derived : Math.max(api, derived)
}

export function canManualClaim(task?: StarTask | null): boolean {
  if (!task || !isManualClaim(task)) return false
  if (taskStatusOf(task) === 'locked') return false
  if (isInviteTask(task)) return claimableCountOf(task) > 0
  if (taskStatusOf(task) === 'claimable') return true
  return claimableCountOf(task) > 0
}

/** 邀请上限 ≥999 视为人数不限制 */
export function isInviteUnlimited(task?: StarTask | null): boolean {
  if (!isInviteTask(task)) return false
  const max = Number(task?.maxPerPeriod ?? task?.max)
  return max >= 999
}

export function isInviteProgressFull(task?: StarTask | null): boolean {
  if (!isInviteTask(task) || isInviteUnlimited(task)) return false
  const max = Number(task?.maxPerPeriod ?? task?.max) || 0
  if (max <= 0) return true
  return (Number(task?.progress) || 0) >= max
}

/** 本人已填他人码，或本任务侧已是终态 */
export function isInviteFillDone(task?: StarTask | null, inviteFilled = false): boolean {
  if (!isInviteTask(task)) return false
  if (inviteFilled) return true
  const status = taskStatusOf(task)
  if (status === 'claimable' || status === 'claimed' || status === 'finished') return true
  return Number(task?.claimedCount) > 0
}

export function progressPercent(task?: StarTask | null): number {
  const max = Number(task?.max) || 0
  if (max <= 0) return 0
  return Math.min(100, Math.floor(((Number(task?.progress) || 0) / max) * 100))
}

export function progressText(task?: StarTask | null): string {
  const progress = Number(task?.progress) || 0
  const max = Number(task?.max) || 0
  let text = `已完成 ${progress}/${max}`
  if (isManualClaim(task)) {
    const left = claimableCountOf(task)
    if (left > 0) text += `，可领 ${left} 次`
  } else if (isAutoClaim(task) && progress > 0) {
    text += ' · 已到账'
  }
  return text
}

/** 奖励 chips：`+50 金币` / `+10 经验`，负数（回扣）保留减号 */
export function rewardChips(task: StarTask | null | undefined, assetsName: string): string[] {
  return (task?.rewards || []).map((reward: StarRewardItem) => {
    const amount = Number(reward?.amount ?? reward?.num ?? reward?.value ?? 0) || 0
    const label =
      reward?.type === 'assets' ? assetsName || '资产' : reward?.type === 'experience' ? '经验' : reward?.type === 'points' ? '积分' : String(reward?.type || '')
    return `${amount > 0 ? '+' : ''}${amount} ${label}`.trim()
  })
}

export function taskButton(task?: StarTask | null, inviteFilled = false): TaskButton {
  if (!task) return { label: '去完成', kind: 'off', hint: '任务数据缺失' }

  if (isInviteTask(task)) {
    if (canManualClaim(task)) return { label: '领取', kind: 'claim' }
    const progress = Number(task.progress) || 0
    const full = isInviteProgressFull(task)
    const status = taskStatusOf(task)
    if (isAutoClaim(task)) {
      if (full && (isInviteFillDone(task, inviteFilled) || status === 'claimed' || status === 'finished')) {
        return { label: '已完成', kind: 'off', hint: '进度已满，奖励自动到账' }
      }
      if (!inviteFilled && progress <= 0 && Number(task.claimedCount) <= 0 && status !== 'claimed' && status !== 'finished') {
        return { label: '去填写', kind: 'jump', to: '/me/invite' }
      }
      return { label: '去完成', kind: 'jump', to: '/me/invite' }
    }
    if (full && isInviteFillDone(task, inviteFilled)) return { label: '已领取', kind: 'off', hint: '进度已满且已领取' }
    return { label: '去完成', kind: 'jump', to: '/me/invite' }
  }

  if (canManualClaim(task)) return { label: '领取', kind: 'claim' }

  const status = taskStatusOf(task)
  const hasJump = Boolean(task.jump && String(task.jump.type || '').toLowerCase() !== 'none' && task.jump.value)
  if (status === 'finished' || status === 'claimed') {
    if (!hasJump && isManualClaim(task)) return { label: '已领取', kind: 'off', hint: '这一份已经领过' }
    if (!hasJump) return { label: '完成', kind: 'off', hint: '任务已完成' }
    return { label: '已完成', kind: 'off', hint: '任务已完成' }
  }
  if (status === 'locked') return { label: '未解锁', kind: 'off', hint: '先完成前置任务' }
  if (isAutoClaim(task)) return { label: '自动发放', kind: 'off', hint: '达成后自动到账' }
  if (!hasJump) {
    if (Number(task.claimedCount) > 0 || Number(task.progress) > 0) return { label: '进行中', kind: 'off', hint: '进度还没走满' }
    return { label: '未完成', kind: 'off', hint: '还没开始做' }
  }

  const to = webPathOfJump(task.jump)
  if (!to) return { label: '去完成', kind: 'off', hint: '网页端还没有这一页' }
  return { label: '去完成', kind: 'jump', to }
}

/** 分组名兜底：接口没给 title 时按 group 名翻 */
export function taskGroupTitle(group?: string): string {
  if (group === 'daily') return '每日任务'
  if (group === 'once' || group === 'growth') return '成长任务'
  return '任务'
}

interface OrderKey {
  home: number
  rank: number
}

export function useDailyTasks() {
  const auth = useAuth()
  const bff = useBff()
  const { app, currencyName } = useAppInfo()

  const groups = ref<StarTaskGroup[]>([])
  const loading = ref(false)
  const loaded = ref(false)
  const note = ref('')
  const busyKey = ref('')
  const inviteEnabled = ref(true)
  const inviteFilled = ref(false)

  /** 接口原分组与任务顺序，只用于排序，不进展示层 */
  let homeGroups: StarTaskGroup[] = []
  const orderKeys = new WeakMap<StarTask, OrderKey>()

  const assetsName = computed(() => String(app.value?.assetsname || '').trim() || currencyName.value)
  const experience = computed(() => Number(auth.user?.experience || 0))
  const level = computed(() => levelOf(experience.value))

  function rankOf(task: StarTask, fallback: number): number {
    if (task.sort != null && task.sort !== '') return Number(task.sort) || 0
    return fallback
  }

  function sortTasks(tasks: StarTask[]): StarTask[] {
    return tasks.slice().sort((a, b) => {
      const pin = Number(canManualClaim(b)) - Number(canManualClaim(a))
      if (pin) return pin
      const ka = orderKeys.get(a)
      const kb = orderKeys.get(b)
      if ((ka?.home ?? 0) !== (kb?.home ?? 0)) return (ka?.home ?? 0) - (kb?.home ?? 0)
      if ((ka?.rank ?? 0) !== (kb?.rank ?? 0)) return (ka?.rank ?? 0) - (kb?.rank ?? 0)
      return String(a.taskKey).localeCompare(String(b.taskKey))
    })
  }

  /** 所有可领任务提到「待领取」组，其余保持原组顺序 */
  function rebuild() {
    const pending: StarTask[] = []
    const rest: StarTaskGroup[] = []
    homeGroups.forEach((group) => {
      const stay: StarTask[] = []
      for (const task of group.tasks || []) {
        if (!task) continue
        if (canManualClaim(task)) pending.push(task)
        else stay.push(task)
      }
      if (stay.length) rest.push({ group: group.group, title: group.title, tasks: sortTasks(stay) })
    })
    const out: StarTaskGroup[] = []
    if (pending.length) out.push({ group: '__claimable__', title: '待领取', tasks: sortTasks(pending) })
    groups.value = out.concat(rest)
  }

  function applyClaimResult(taskKey: string, data?: Record<string, unknown> | null) {
    if (!data) return
    const fields = ['progress', 'max', 'maxPerPeriod', 'claimedCount', 'claimableCount', 'status'] as const
    for (const group of homeGroups) {
      const task = (group.tasks || []).find((item) => item?.taskKey === taskKey)
      if (!task) continue
      for (const field of fields) {
        const value = data[field]
        if (value != null) (task as unknown as Record<string, unknown>)[field] = value
      }
      return
    }
  }

  async function load() {
    if (!auth.logged) return
    loading.value = true
    try {
      const [invite, list] = await Promise.all([
        bff.get<{ code: number; data?: { enabled?: boolean | number; filled?: boolean | number } }>('/invite/myCode', {}),
        bff.get<{ code: number; msg?: string; data?: { groups?: StarTaskGroup[] } }>('/task/list', {})
      ])

      if (invite?.code === 1 && invite.data) {
        inviteEnabled.value = invite.data.enabled !== false && invite.data.enabled !== 0
        inviteFilled.value = invite.data.filled === true || invite.data.filled === 1 || String(invite.data.filled) === '1'
      } else {
        inviteEnabled.value = false
        inviteFilled.value = false
      }

      if (list?.code !== 1) {
        note.value = list?.msg || '任务没取回来，待会儿再试'
        return
      }

      const homes: StarTaskGroup[] = []
      for (const [home, group] of (list.data?.groups || []).entries()) {
        const tasks = (group.tasks || []).filter((task) => Boolean(task?.taskKey) && (inviteEnabled.value || !isInviteTask(task)))
        if (!tasks.length) continue
        tasks.forEach((task, index) => orderKeys.set(task, { home, rank: rankOf(task, index) }))
        homes.push({ group: String(group.group || ''), title: group.title || taskGroupTitle(group.group), tasks })
      }
      homeGroups = homes
      note.value = ''
      rebuild()
    } finally {
      loading.value = false
      loaded.value = true
    }
  }

  async function claim(task: StarTask) {
    if (busyKey.value || !canManualClaim(task)) return
    busyKey.value = task.taskKey
    try {
      const res = await $fetch<{ code: number; msg?: string; data?: Record<string, unknown> }>('/api/sign', {
        method: 'POST',
        body: { kind: 'taskClaim', taskKey: task.taskKey }
      })
      const message = String(res?.msg || '')
      note.value = message || (res?.code === 1 ? '领取成功' : '领取失败')
      if (res?.code === 1) {
        applyClaimResult(task.taskKey, res.data)
        await auth.refresh()
        rebuild()
        return
      }
      if (/不可领取|已领取/.test(message)) await load()
    } finally {
      busyKey.value = ''
    }
  }

  return {
    groups,
    loading,
    loaded,
    note,
    busyKey,
    inviteEnabled,
    inviteFilled,
    assetsName,
    experience,
    level,
    load,
    claim
  }
}