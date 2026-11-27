/**
 * 系统通知的展示与路由判断，逐条对齐 App `utils/inboxSystemRoute.js`。
 * 这里只放纯函数，方便页面、抽屉和以后别的收件箱页面共用。
 */
import type { StarInboxItem } from '~/types/starpro'

export type SystemNoticeKind = 'audit' | 'post' | 'plain'

/** 系统发送人：type=system，且 userJson 标记为系统或 uid 为 0 */
export function isSystemInboxSender(item: StarInboxItem | null | undefined): boolean {
  if (!item || item.type !== 'system') return false
  const user = item.userJson
  if (user && (user.groupKey === 'system' || Number(user.uid) === 0)) return true
  return Number(item.uid) === 0
}

/** 系统通知的显示名：优先后端拼的 userJson.name，否则「系统消息」 */
export function systemSenderName(item: StarInboxItem | null | undefined): string {
  if (!item) return ''
  if (isSystemInboxSender(item)) {
    if (item.userJson?.name) return item.userJson.name
    return '系统消息'
  }
  return item.userJson?.name || ''
}

/** 底部「操作人：xxx」，仅系统通知且 operatorJson 有名字时显示 */
export function systemOperatorLabel(item: StarInboxItem | null | undefined): string {
  if (!item || item.type !== 'system') return ''
  const name = item.operatorJson?.name
  return name ? '操作人：' + name : ''
}

/** 管理审核类通知：App 会跳到 pages/manage/*，网页端这一批页面还没做 */
export function isModeratorAuditNotice(item: StarInboxItem | null | undefined): boolean {
  if (!item || item.type !== 'system') return false
  if (item.auditType) return true
  const text = (item.text || '').trim()
  if (!text) return false
  if (/^你的/.test(text) && /审核/.test(text)) return false
  if (/已被删除|被删除|已删除/.test(text)) return false
  if (/待审核|等待审核|待审/.test(text)) return true
  if (/有新.*(帖子|动态|评论|文章|商品|广告|提现)/.test(text)) return true
  return false
}

/** 文案是否是帖子相关（可跳帖子详情） */
export function isPostRelatedSystemText(text: string | null | undefined): boolean {
  if (!text) return false
  if (/已被删除|被删除|已删除/.test(text)) return false
  if (/待审核|等待审核|待审/.test(text)) return false
  if (/^你的(帖子|视频|图文|实况)/.test(text)) return true
  if (/发布成功|转码/.test(text)) return true
  if (/置顶|加精|锁定|轮播/.test(text)) return true
  return false
}

/** 系统通知里的帖子 id：优先 postJson.id，否则帖子类文案 + 数字 value */
export function pickSystemPostId(item: StarInboxItem | null | undefined): string {
  if (!item || item.type !== 'system') return ''
  if (item.postJson?.id != null && item.postJson.id !== undefined) return String(item.postJson.id)
  if (!isPostRelatedSystemText(item.text)) return ''
  const value = item.value
  if (value == null || value === 0) return ''
  const text = String(value).trim()
  return /^\d+$/.test(text) ? text : ''
}

/** 一行系统通知最终归类：审核（待开放） / 帖子 / 纯通知 */
export function systemNoticeKind(item: StarInboxItem | null | undefined): SystemNoticeKind {
  if (!item || item.type !== 'system') return 'plain'
  if (isModeratorAuditNotice(item)) return 'audit'
  if (pickSystemPostId(item)) return 'post'
  return 'plain'
}

/** 帖子类系统通知的目标地址；其余返回空串 */
export function systemNoticePostId(item: StarInboxItem | null | undefined): string {
  if (!item || systemNoticeKind(item) !== 'post') return ''
  return pickSystemPostId(item)
}

/** Asia/Shanghai 的日期与时分，SSR / 客户端结果一致 */
export function systemTimeParts(ts: number): {
  year: string
  month: string
  day: string
  hour: string
  minute: string
  dayLabel: string
  timeLabel: string
  full: string
} {
  const date = new Date((Number(ts) || 0) * 1000)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(date)
  const at = (type: string) => parts.find((p) => p.type === type)?.value || ''
  const year = at('year')
  const month = at('month')
  const day = at('day')
  const hour = at('hour') === '24' ? '00' : at('hour')
  const minute = at('minute')
  return {
    year,
    month,
    day,
    hour,
    minute,
    dayLabel: `${month}-${day}`,
    timeLabel: `${hour}:${minute}`,
    full: `${year}-${month}-${day} ${hour}:${minute}`
  }
}
