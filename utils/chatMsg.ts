/**
 * 会话消息的展示规则（私聊 + 群聊）：时间戳、日期分隔、正文 HTML、语音可播判定、转账正文解析、会话预览。
 * 专属页（`pages/chat/[id]/index.vue`）、气泡（`components/chat/ChatBubble.vue`）、
 * 面板内嵌会话（`components/message/MessageChat.vue`）共用这一份，避免各写一套。
 */
import type { StarChatMsg } from '~/types/starpro'
import { shanghaiDateTime, shanghaiDay, shanghaiWeekday, shanghaiYear } from '~/utils/time'
import { renderRich } from '~/utils/richText'

/** 一条消息的长度上限，对齐 App chat.vue 输入框的 300 */
export const MSG_MAX_LENGTH = 300

/** 会话页轮询间隔，对齐 App `startMsgListPolling` 的 3000ms */
export const MSG_POLL_MS = 3000

/** Asia/Shanghai 的日期键，用来判断「要不要插日期分隔」 */
export function dayKey(ts: number): string {
  return shanghaiDay(ts)
}

/** Asia/Shanghai 的时分，消息气泡与会话行共用 */
function clockLabel(ts: number): string {
  const { hour, minute } = shanghaiDateTime(ts)
  return `${hour}:${minute}`
}

/** 日期分隔行的文案：今天 / 昨天 / 同一年只给月日 */
export function dayLabel(day: string): string {
  const today = dayKey(Date.now() / 1000)
  if (day === today) return '今天'
  if (day === dayKey(Date.now() / 1000 - 86400)) return '昨天'
  const [y, m, d] = day.split('-')
  return y === shanghaiYear() ? `${Number(m)}月${Number(d)}日` : `${y}年${Number(m)}月${Number(d)}日`
}

/** 对齐 App `formatDate`：今天只给时间，昨天给「昨天」，一周内给周几，更早给日期 */
export function msgStamp(ts: number): string {
  if (!ts) return ''
  const now = Math.floor(Date.now() / 1000)
  const key = dayKey(ts)
  const time = clockLabel(ts)
  if (key === dayKey(now)) return time
  if (key === dayKey(now - 86400)) return `昨天 ${time}`
  if (now - ts < 6 * 86400) return `${shanghaiWeekday(ts)} ${time}`
  const { year, month, day } = shanghaiDateTime(ts)
  const md = `${Number(month)}月${Number(day)}日`
  return year === shanghaiYear() ? `${md} ${time}` : `${year}年${md} ${time}`
}

/**
 * 文本消息的正文 HTML：走与帖子同一套 `renderRich`（白名单清洗 + 表情 + 链接 + @提及）。
 * 专属页气泡和抽屉里的会话都用这一份，免得面板把 `::(开心)` 原样显示成字符。
 * `names` 是 uid→昵称，缺键时 renderRich 回落「用户123」；会话侧由 `useChatMentions` 补齐。
 */
export function chatHtml(raw: string | undefined, isVip: boolean, names: Record<string, string> = {}): string {
  return renderRich(String(raw || ''), { isComment: false, isVip, isAuthor: false, purview: 0, names })
}

/** 录音端产出 webm，历史消息有 mp3/m4a/amr 等：只认这几种后缀，其余按「暂不支持」展示 */
export function isPlayableAudio(url?: string): boolean {
  const clean = String(url || '').split('?')[0].toLowerCase()
  return /\.(mp3|m4a|aac|wav|amr|ogg|webm)$/.test(clean)
}

/**
 * 转账消息的载荷（App `utils/chatTransferSpark.js` buildLocalTransferMsg 的 JSON 形状）。
 * `status`：0 待领取 / 1 已存入余额 / 2 已超时退回；`expireAt` 是秒。
 */
export interface TransferPayload {
  amount: number
  remark: string
  transferId: string
  fromUid: number
  toUid: number
  status: number
  expireAt: number
}

/** App 分享视频时写进文本消息的协议前缀；后面跟一段 JSON */
const VIDEO_SHARE_PREFIX = '@@SP_VIDEO_SHARE@@'

export interface VideoSharePayload {
  title: string
  cover: string
  href: string
  postId: number
}

/** 只接受站内路径和 http(s) 图片，别把协议里的外链直接塞进 href */
function shareImage(raw: unknown): string {
  const value = String(raw || '').trim()
  if (/^https?:\/\//i.test(value) || /^\/(?!\/)/.test(value)) return value
  return ''
}

/** 分享 JSON 里的 url 可能是 App 的短链页，尽量还原成网页帖子地址 */
function shareHref(raw: unknown, postId: number): string {
  if (postId > 0) return '/post/' + postId
  const value = String(raw || '').trim()
  if (!value) return ''
  if (/^\/post\/\d+/.test(value)) return value
  try {
    const url = new URL(value, 'https://web.tbwork.cn')
    const match = url.pathname.match(/\/post\/(\d+)/)
    if (match) return '/post/' + match[1]
    const id = Number(url.searchParams.get('id') || 0)
    if (id > 0) return '/post/' + id
  } catch {
    /* 不是可解析地址就只当分享卡片，不跳外链 */
  }
  return ''
}

/**
 * 视频分享消息：正文是 `@@SP_VIDEO_SHARE@@{...}`，不是给人看的文本。
 * 解析失败也返回一张只有标题的卡片，避免把整段 JSON 原样露在会话里。
 */
export function videoShareOf(raw?: string): VideoSharePayload | null {
  const text = String(raw || '')
  const at = text.indexOf(VIDEO_SHARE_PREFIX)
  if (at < 0) return null
  const body = text.slice(at + VIDEO_SHARE_PREFIX.length).trim()
  let data: Record<string, unknown> = {}
  try {
    const parsed = JSON.parse(body) as unknown
    if (parsed && typeof parsed === 'object') {
      const root = parsed as Record<string, unknown>
      const nested = root.data
      data = nested && typeof nested === 'object' ? (nested as Record<string, unknown>) : root
    }
  } catch {
    /* 协议坏了也只给卡片，不露 JSON */
  }
  const postId = Number(data.postid || data.postId || 0)
  const rawTitle = String(data.title || data.pushPreview || data.desc || '视频分享')
  const title = rawTitle.replace(/^\[视频分享\]\s*/, '').trim() || '视频分享'
  return {
    title,
    cover: shareImage(data.cover),
    href: shareHref(data.url, postId),
    postId
  }
}

/** 转账消息的正文是 JSON（金额/备注/单号/状态）；不是 JSON 就整段当备注 */
export function transferOf(text?: string): TransferPayload {
  const raw = String(text || '')
  const empty: TransferPayload = {
    amount: 0,
    remark: '',
    transferId: '',
    fromUid: 0,
    toUid: 0,
    status: 0,
    expireAt: 0
  }
  try {
    const parsed = JSON.parse(raw) as Partial<TransferPayload> | null
    if (parsed && typeof parsed === 'object') {
      return {
        amount: Number(parsed.amount || 0),
        remark: String(parsed.remark ?? ''),
        transferId: String(parsed.transferId ?? ''),
        fromUid: Number(parsed.fromUid || 0),
        toUid: Number(parsed.toUid || 0),
        status: Number(parsed.status || 0),
        expireAt: Number(parsed.expireAt || 0)
      }
    }
  } catch {
    /* 不是 JSON，走原文 */
  }
  return { ...empty, remark: raw }
}

/** 对齐 App `transferStatusLabel(status, isReceiver)` */
export function transferStatusText(status: number, isReceiver: boolean): string {
  const s = Number(status) || 0
  if (s === 1) return '已存入余额'
  if (s === 2) return '已超时退回'
  return isReceiver ? '领取' : '待对方领取'
}

/** 对齐 App `remainExpireText(expireAt)`：还在待领取时给倒计时文案 */
export function transferRemainText(expireAt: number): string {
  const end = Number(expireAt || 0) * 1000
  if (!end) return ''
  const ms = end - Date.now()
  if (ms <= 0) return '即将退回'
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  if (h > 0) return `剩余 ${h} 小时${m > 0 ? `${m} 分` : ''}`
  return `剩余 ${Math.max(1, m)} 分`
}

/** 只有「待领取 + 收款是我」才让卡片可点（App chat-transfer-card.vue:59 canClaim） */
export function transferClaimable(payload: TransferPayload, myUid: number): boolean {
  if (Number(payload.status) !== 0) return false
  const to = Number(payload.toUid || 0)
  return Boolean(myUid) && to === Number(myUid)
}

/** 会话最后一条消息的预览形状：`myChat` 的 `lastMsg` 和 `allChat` 的都算，字段全可选 */
interface PreviewMsg {
  type?: number
  uid?: number
  text?: string
  previewText?: string
}

/**
 * type=4 系统提示的文案，逐条对齐 App `utils/chatSystemTip.js`：
 *  - `ban`：群聊「管理员开启全体禁言」，私聊按是谁屏蔽了谁；
 *  - 解除控制码（空 / unban / noban / 0 / 短英文码）：群聊「管理员关闭全体禁言」，私聊「解除屏蔽」；
 *  - 其它（火花点亮、升降级等）：原样展示后端文案。
 * `bracket` 给列表预览用，加方括号区分系统提示与普通消息。
 */
export function chatSystemTip(
  msg: PreviewMsg | null | undefined,
  opts: { group?: boolean; myUid?: number; bracket?: boolean } = {}
): string {
  const text = msg?.text != null ? String(msg.text) : ''
  const display = text || (msg?.previewText != null ? String(msg.previewText) : '')
  const isSelf = Boolean(msg) && opts.myUid != null && String(msg?.uid ?? '') === String(opts.myUid)
  let out = ''
  if (text === 'ban') {
    out = opts.group ? '管理员开启全体禁言' : isSelf ? '你屏蔽了对方' : '对方屏蔽了你'
  } else if (isUnbanCode(text)) {
    out = opts.group ? '管理员关闭全体禁言' : isSelf ? '你解除了屏蔽' : '对方解除了屏蔽'
  } else {
    out = display
  }
  if (!out) return ''
  return opts.bracket ? `[${out}]` : out
}

/** 历史「解除屏蔽 / 关闭全体禁言」控制码：含中文或长文案的普通提示不算 */
function isUnbanCode(text: string): boolean {
  if (text === '' || text === 'unban' || text === 'noban' || text === '0') return true
  if (/[\u4e00-\u9fff]/.test(text) || text.length > 16) return false
  return /^[a-zA-Z0-9_]+$/.test(text) && text !== 'ban'
}

/**
 * 会话最后一条消息的预览文案（对齐 App `msg.vue` / `inbox/group.vue` 的模板分支）：
 * 0 文本 / 1 图片 / 2 语音 / 4 系统提示 / 5 转账，其余「[消息]」。
 * 群聊列表在正文前加发送者（`我:` / `群名:`），系统提示不加。
 */
export function chatPreview(
  chat: { lastMsg?: PreviewMsg | null },
  opts: { group?: boolean; myUid?: number; senderName?: string } = {}
): string {
  const msg = chat.lastMsg
  if (!msg) return '暂无消息'
  const type = Number(msg.type || 0)
  let body: string
  if (type === 4) body = chatSystemTip(msg, { group: opts.group, myUid: opts.myUid, bracket: true })
  else if (type === 1) body = '[图片]'
  else if (type === 2) body = '[语音]'
  else if (type === 5) body = '[转账]'
  else if (type === 0) {
    const share = videoShareOf(msg.text)
    body = share ? `[视频分享] ${share.title}` : (msg.text || '').replace(/<[^>]*>/g, '').trim() || '暂无消息'
  } else body = '[消息]'
  if (!opts.group || type === 4) return body
  const who = Number(msg.uid ?? 0) === Number(opts.myUid ?? 0) ? '我' : opts.senderName || '群聊'
  return `${who}: ${body}`
}

/** 会话行的时间（对齐 App `chatFormatDate`）：今天给时分，其它给月日 */
export function chatStamp(ts: number): string {
  if (!ts) return ''
  const at = shanghaiDateTime(ts)
  const today = shanghaiDateTime(new Date())
  if (at.year === today.year && at.month === today.month && at.day === today.day) return clockLabel(ts)
  return at.month + '-' + at.day
}

/** 一条消息的稳定标识：有 id 用 id，乐观消息用「时间 + 内容」兜（同秒连发两条也不会被吞） */
export function chatMsgKey(msg: StarChatMsg): string {
  return msg.id ? 'i' + msg.id : 'c' + msg.created + ':' + String(msg.text ?? msg.url ?? '')
}
