import type { StarRewardItem } from '~/types/starpro'

/**
 * 任务 / 签到奖励的展示口径，逐条对齐 App `StarAPP源码/ViceTable/utils/taskReward.js`：
 * 金额可能落在 amount / num / value 三个字段；正数带 `+`，负数保留 `-`；类型按站点资产名替换。
 */

export function rewardAmount(item?: StarRewardItem | null): number {
  if (!item) return 0
  for (const key of ['amount', 'num', 'value'] as const) {
    const raw = item[key]
    if (raw == null) continue
    const n = Number(raw)
    if (Number.isFinite(n)) return n
  }
  return 0
}

function rewardTypeLabel(type: string | undefined, assetsName: string): string {
  if (type === 'assets') return assetsName || '资产'
  if (type === 'experience') return '经验'
  if (type === 'points') return '积分'
  return type || ''
}

export function formatRewardItem(item: StarRewardItem | null | undefined, assetsName: string): string {
  if (!item) return ''
  const n = rewardAmount(item)
  const prefix = n > 0 ? '+' : ''
  return `${prefix}${n} ${rewardTypeLabel(item.type, assetsName)}`.trim()
}

export function formatRewardList(list: StarRewardItem[] | null | undefined, assetsName: string): string {
  return (list || []).map((item) => formatRewardItem(item, assetsName)).filter(Boolean).join(' · ')
}

/** 是否有可展示的正数奖励 */
export function hasPositiveRewards(list?: StarRewardItem[] | null): boolean {
  return (list || []).some((item) => rewardAmount(item) > 0)
}

/**
 * 按连续天数取每日档位奖励（超出最大 day 时按最大档循环），
 * 对应 App `taskReward.js pickDailyRewards`。
 */
export function pickDailyRewards(
  dailyRewards: { day: number; rewards: StarRewardItem[] }[] | undefined,
  day: number
): StarRewardItem[] {
  const list = dailyRewards || []
  let next = Number(day) || 1
  if (next < 1) next = 1
  const hit = list.find((item) => Number(item.day) === next)
  if (hit) return hit.rewards || []
  if (!list.length) return []
  const maxDay = list.reduce((max, item) => Math.max(max, Number(item.day) || 0), 0)
  if (maxDay > 0) {
    const cycle = ((next - 1) % maxDay) + 1
    const wrapped = list.find((item) => Number(item.day) === cycle)
    if (wrapped) return wrapped.rewards || []
  }
  return list[list.length - 1]?.rewards || []
}
