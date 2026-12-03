/**
 * App 端展示层的格式化函数，逐条对齐 pages/forum/info.vue：
 *   formatDate 1207-1240 / formatNumber 1671-1674 / getLv ← utils/api.js:1743 getLever
 * 放在这里而不是直接写在页面里，是因为评论组件与正文头都要用。
 */
import { shanghaiDateTime, shanghaiDay, shanghaiYear } from '~/utils/time'

/** 与 App formatDate 同款：60 秒内「N秒前」，1 小时内「N分钟前」，24 小时内「N小时前」，7 天内「N天前」，同年「MM月DD日」，否则「YYYY年MM月DD日」 */
export function formatDate(ts?: number | null): string {
  const t = Number(ts || 0)
  if (!t) return ''
  const d = new Date(t * 1000)
  const gap = Date.now() / 1000 - t
  if (gap < 60) return `${Math.max(1, Math.floor(gap))}秒前`
  if (gap < 3600) return `${Math.floor(gap / 60)}分钟前`
  if (gap < 86400) return `${Math.floor(gap / 3600)}小时前`
  if (gap < 86400 * 7) return `${Math.floor(gap / 86400)}天前`
  // 绝对日期按站点时区算：服务端容器是 UTC，用本地 getMonth/getDate 会在凌晨差一天
  const parts = shanghaiDateTime(d)
  if (parts.year === shanghaiYear()) return `${parts.month}月${parts.day}日`
  return `${parts.year}年${parts.month}月${parts.day}日`
}

/** 论坛列表用的相对时间：刚刚 / N分钟前 / N小时前 / N天前 / N个月前 / N年前 */
export function relativeDate(ts?: number | string | null): string {
  const t = Number(ts || 0)
  if (!t) return ''
  const gap = Math.max(0, Date.now() / 1000 - t)
  if (gap < 60) return '刚刚'
  if (gap < 3600) return `${Math.floor(gap / 60)}分钟前`
  if (gap < 86400) return `${Math.floor(gap / 3600)}小时前`
  if (gap < 86400 * 30) return `${Math.floor(gap / 86400)}天前`
  if (gap < 86400 * 365) return `${Math.floor(gap / (86400 * 30))}个月前`
  return `${Math.floor(gap / (86400 * 365))}年前`
}

/** 绝对值时间（列表卡片的 meta 用，形如 2026-11-26；时区固定 Asia/Shanghai） */
export function stampDate(ts?: number | null): string {
  const t = Number(ts || 0)
  if (!t) return ''
  return shanghaiDay(t)
}

/** 与 App formatNumber 同款：>=1e4 → Nw，>=1e3 → Nk */
export function formatNumber(n?: number | null): string {
  const v = Number(n || 0)
  if (!Number.isFinite(v) || v <= 0) return '0'
  if (v >= 10000) return `${(v / 10000).toFixed(1)}w`
  if (v >= 1000) return `${(v / 1000).toFixed(1)}k`
  return String(Math.floor(v))
}

/** 榜单热度：保留一位小数，过千写 k、过万写 w（App featuredRank 行尾同款） */
export function heatOf(n?: number | null): string {
  const v = Number(n)
  if (!Number.isFinite(v)) return '0.0'
  if (v >= 10000) return (v / 10000).toFixed(1) + 'w'
  if (v >= 1000) return (v / 1000).toFixed(1) + 'k'
  return v.toFixed(1)
}

/** 等级下限：与 App utils/api.js:1743 getLever 一致（9 级封顶） */
const LEVEL_FLOORS = [0, 10, 50, 200, 500, 1000, 2000, 5000, 10000] as const

/** 与 App utils/api.js:1743 getLever 同款分档 */
export function levelOf(experience?: number | null): number {
  const e = Number(experience || 0)
  let level = 1
  for (let i = 1; i < LEVEL_FLOORS.length; i++) {
    if (e >= LEVEL_FLOORS[i]) level = i + 1
  }
  return level
}

/** 与 App utils/taskReward.js calcLevelProgress 同款：签到页的等级/进度/距下一级 */
export function levelProgress(experience?: number | null): {
  level: number
  nextLevel: number
  remain: number
  percent: number
  maxed: boolean
} {
  const exp = Number(experience || 0)
  const level = levelOf(exp)
  const maxed = exp >= 10000
  const floor = LEVEL_FLOORS[level - 1] ?? 0
  const next = maxed ? floor : LEVEL_FLOORS[level] ?? floor
  const span = Math.max(1, next - floor)
  const done = Math.max(0, exp - floor)
  return {
    level,
    nextLevel: maxed ? level : level + 1,
    remain: maxed ? 0 : Math.max(0, next - exp),
    percent: maxed ? 100 : Math.min(100, Math.floor((done / span) * 100)),
    maxed
  }
}

/** 与 App utils/tipConfig.js 同款：平台抽成后的作者实收 */
export function calcAuthorReceive(amount: number, rate: number): number {
  const tip = Math.max(0, Math.floor(Number(amount) || 0))
  const r = Math.min(100, Math.max(0, Math.floor(Number(rate) || 0)))
  let cut = Math.floor((tip * r) / 100)
  if (cut >= tip) cut = Math.max(0, tip - 1)
  return tip - cut
}

/** 与 App tipPlatformFeeText 同款文案 */
export function tipFeeText(rate: number): string {
  const r = Math.floor(Number(rate) || 0)
  return r > 0 ? `平台将收取打赏金额的 ${r}% 作为服务费` : ''
}

/** App getLocal：local 形如 "国家|省|市|区"，第 4 段为空或 0 时用第 3 段 */
export function localOf(raw?: string | null): string {
  const text = String(raw || '').trim()
  if (!text) return ''
  if (!text.includes('|')) return text
  const parts = text.split('|')
  const pick = parts[3] && parts[3] !== '0' ? parts[3] : parts[2]
  return pick || ''
}