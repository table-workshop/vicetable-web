/**
 * 私聊消息的展示规则：时间戳、日期分隔、正文 HTML、语音可播判定、转账正文解析。
 * 专属页（`pages/chat/[id]/index.vue`）、气泡（`components/chat/ChatBubble.vue`）、
 * 面板内嵌会话（`components/message/MessageChat.vue`）共用这一份，避免各写一套。
 */
import { shanghaiDateTime, shanghaiDay, shanghaiWeekday, shanghaiYear } from '~/utils/time'
import { renderRich } from '~/utils/richText'
import type { StarChat } from '~/types/starpro'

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
 */
export function chatHtml(raw: string | undefined, isVip: boolean): string {
  return renderRich(String(raw || ''), { isComment: false, isVip, isAuthor: false, purview: 0 })
}

/** 语音消息只渲染不录制：能播的只认这几种后缀，其余按「暂不支持」展示 */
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

/** 会话最后一条消息的预览文案（对齐 App msg.vue 模板分支：0 文本 / 1 图 / 2 语音 / 4 系统 / 5 转账） */
export function chatPreview(chat: StarChat): string {
  const msg = chat.lastMsg
  if (!msg) return '暂无消息'
  const type = Number(msg.type || 0)
  if (type === 1) return '[图片]'
  if (type === 2) return '[语音]'
  if (type === 5) return '[转账]'
  if (type !== 0) return '[消息]'
  return (msg.text || '').replace(/<[^>]*>/g, '').trim() || '暂无消息'
}

/** 会话行的时间（对齐 App `chatFormatDate`）：今天给时分，其它给月日 */
export function chatStamp(ts: number): string {
  if (!ts) return ''
  const at = shanghaiDateTime(ts)
  const today = shanghaiDateTime(new Date())
  if (at.year === today.year && at.month === today.month && at.day === today.day) return clockLabel(ts)
  return at.month + '-' + at.day
}
