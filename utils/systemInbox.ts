/**
 * 系统通知的展示与路由判断，逐条对齐 App `utils/inboxSystemRoute.js`。
 * 这里只放纯函数，方便页面、抽屉和以后别的收件箱页面共用。
 */
import type { StarInboxItem } from '~/types/starpro'
import { splitPics } from '~/utils/postMedia'
import { renderComment } from '~/utils/richText'
import { shanghaiDateTime } from '~/utils/time'

type SystemNoticeKind = 'audit' | 'post' | 'plain'

/** 系统发送人：type=system，且 userJson 标记为系统或 uid 为 0 */
function isSystemInboxSender(item: StarInboxItem | null | undefined): boolean {
  if (!item || item.type !== 'system') return false
  const user = item.userJson
  if (user && (user.groupKey === 'system' || Number(user.uid) === 0)) return true
  return Number(item.uid) === 0
}

/** 发送人显示名：设置名 screenName 优先，其次账号 name，最后系统消息兜底 */
export function systemSenderName(item: StarInboxItem | null | undefined): string {
  if (!item) return ''
  const label = String(item.userJson?.screenName || item.userJson?.name || '').trim()
  if (isSystemInboxSender(item)) return label || '系统消息'
  return label
}

/** 底部「操作人：xxx」，仅系统通知且 operatorJson 有名字时显示 */
export function systemOperatorLabel(item: StarInboxItem | null | undefined): string {
  if (!item || item.type !== 'system') return ''
  const name = item.operatorJson?.name
  return name ? '操作人：' + name : ''
}

/**
 * 通知里的图片，对齐 App `message.vue:getCommentPics` 的兜底顺序：
 * `pic` → `commentsInfo.pic` → `commentJson.pic`。
 */
export function inboxPics(item: StarInboxItem | null | undefined): string[] {
  if (!item) return []
  const raw = item.pic || item.commentsInfo?.pic || item.commentJson?.pic
  return splitPics(raw)
}

/** 引用标题（帖子/文章标题），App `commentRefTitle` + `postTitle` 的合并口径 */
export function inboxRefTitle(item: StarInboxItem | null | undefined): string {
  if (!item) return ''
  return item.contenTitle || item.contentsInfo?.title || item.postTitle || ''
}

/**
 * 正文 HTML。App `showCommentText`：互动通知一律显示正文，
 * 其余类型在正文不是占位串 `[图片]` 时才显示。
 */
export function inboxTextHtml(
  item: StarInboxItem | null | undefined,
  names: Record<string, string> = {}
): string {
  if (!item) return ''
  const text = String(item.text || '')
  if (!text) return ''
  const atType = AT_TYPES.includes(item.type)
  if (!atType && text === '[图片]') return ''
  return renderComment(text, names)
}

/**
 * 评论区才带的名片标签，对齐 App `message.vue` 顶部的两个 `<text>`：
 * 自定义称号（userJson.customize）与 VIP（vip=1 普通 / 其它金色）。
 */
export function inboxUserTags(item: StarInboxItem | null | undefined): { text: string; kind: 'custom' | 'vip' | 'vip-gold' }[] {
  if (!item || item.type !== 'comment' || !item.userJson) return []
  const tags: { text: string; kind: 'custom' | 'vip' | 'vip-gold' }[] = []
  const customize = String(item.userJson.customize || '').trim()
  if (customize) tags.push({ text: customize, kind: 'custom' })
  if (Number(item.userJson.isvip || 0) > 0) {
    tags.push({ text: 'VIP', kind: Number(item.userJson.vip) === 1 ? 'vip' : 'vip-gold' })
  }
  return tags
}

/** 管理审核类通知：App 会跳到 pages/manage/*，网页端这一批页面还没做 */
function isModeratorAuditNotice(item: StarInboxItem | null | undefined): boolean {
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
function isPostRelatedSystemText(text: string | null | undefined): boolean {
  if (!text) return false
  if (/已被删除|被删除|已删除/.test(text)) return false
  if (/待审核|等待审核|待审/.test(text)) return false
  if (/^你的(帖子|视频|图文|实况)/.test(text)) return true
  if (/发布成功|转码/.test(text)) return true
  if (/置顶|加精|锁定|轮播/.test(text)) return true
  return false
}

/** 系统通知里的帖子 id：优先 postJson.id，否则帖子类文案 + 数字 value */
function pickSystemPostId(item: StarInboxItem | null | undefined): string {
  if (!item || item.type !== 'system') return ''
  if (item.postJson?.id != null) return String(item.postJson.id)
  if (!isPostRelatedSystemText(item.text)) return ''
  // value 可能是 0（通知本身没挂帖子），只能是正整数字面量才当 id，否则会拼出 /post/0 的死链
  const value = String(item.value ?? '').trim()
  return /^[1-9]\d*$/.test(value) ? value : ''
}

/** 一行系统通知最终归类：审核提醒 / 帖子 / 纯通知 */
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

/** mention 的各种 type 拼写（后端历史数据里都出现过）；群聊 value 是 chatId，不能当帖子 */
const AT_TYPES = ['mention', 'at_mention', 'at', 'atRemind']
const POSITIVE_ID = /^[1-9]\d*$/

/**
 * 互动消息要跳的帖子 id，对齐 App `utils/inboxActionRoute.js:pickInboxPostId`：
 * 优先 postJson.id；postComment 用 value；mention 只认纯数字 value。
 */
function inboxPostId(item: StarInboxItem | null | undefined): string {
  if (!item) return ''
  if (item.bizType === 'space') return ''
  const post = String(item.postJson?.id ?? '').trim()
  if (POSITIVE_ID.test(post)) return post
  if (item.type !== 'postComment' && !AT_TYPES.includes(item.type)) return ''
  const value = String(item.value ?? '').trim()
  return POSITIVE_ID.test(value) ? value : ''
}

/** 动态提醒的详情 id：spaceJson.id 优先，老数据用 bizType=space + value */
function inboxSpaceId(item: StarInboxItem | null | undefined): string {
  if (!item) return ''
  const json = String(item.spaceJson?.id ?? '').trim()
  if (POSITIVE_ID.test(json)) return json
  if (item.bizType !== 'space' && item.type !== 'space') return ''
  const value = String(item.value ?? '').trim()
  return POSITIVE_ID.test(value) ? value : ''
}

/**
 * 一行消息点开后的网页端去处；空串表示不可点。
 * 动态提醒必须回 /space/{id}，帖子提醒才回 /post/{id}；
 * 文章版块网页端没有，mention 没有目标时回落到发件人主页。
 */
export function inboxTarget(item: StarInboxItem | null | undefined): string {
  if (!item) return ''
  if (item.type === 'system') {
    const postId = systemNoticePostId(item)
    return postId ? `/post/${postId}?from=messages` : ''
  }
  if (item.type === 'finance') return '/me/wallet'
  const spaceId = inboxSpaceId(item)
  if (spaceId) return `/space/${spaceId}?from=messages`
  const postId = inboxPostId(item)
  if (postId) return `/post/${postId}?from=messages`
  const uid = Number(item.userJson?.uid || item.uid || 0)
  return uid ? `/user/${uid}?from=messages` : ''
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
  const { year, month, day, hour, minute } = shanghaiDateTime(Number(ts) || 0)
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
