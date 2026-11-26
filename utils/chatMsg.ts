/**
 * 私聊消息的展示规则：时间戳、日期分隔、语音可播判定、转账正文解析。
 * 专属页（`pages/chat/[id].vue`）、气泡（`components/chat/ChatBubble.vue`）、
 * 面板内嵌会话（`components/message/MessageChat.vue`）共用这一份，避免各写一套。
 */

/** 一条消息的长度上限，对齐 App chat.vue 输入框的 300 */
export const MSG_MAX_LENGTH = 300

/** 会话页轮询间隔，对齐 App `startMsgListPolling` 的 3000ms */
export const MSG_POLL_MS = 3000

/** Asia/Shanghai 的日期键，用来判断「要不要插日期分隔」 */
export function dayKey(ts: number): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(ts * 1000))
}

/** 日期分隔行的文案：今天 / 昨天 / 同一年只给月日 */
export function dayLabel(day: string): string {
  const today = dayKey(Date.now() / 1000)
  if (day === today) return '今天'
  if (day === dayKey(Date.now() / 1000 - 86400)) return '昨天'
  const [y, m, d] = day.split('-')
  const thisYear = new Date().getFullYear()
  return Number(y) === thisYear ? `${Number(m)}月${Number(d)}日` : `${y}年${Number(m)}月${Number(d)}日`
}

/** 对齐 App `formatDate`：今天只给时间，昨天给「昨天」，一周内给周几，更早给日期 */
export function msgStamp(ts: number): string {
  if (!ts) return ''
  const now = Math.floor(Date.now() / 1000)
  const key = dayKey(ts)
  const time = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).format(new Date(ts * 1000))
  if (key === dayKey(now)) return time
  if (key === dayKey(now - 86400)) return `昨天 ${time}`
  if (now - ts < 6 * 86400) {
    const week = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', weekday: 'short' }).format(
      new Date(ts * 1000)
    )
    return `${week} ${time}`
  }
  const year = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric' }).format(
    new Date(ts * 1000)
  )
  const md = `${new Date(ts * 1000).getMonth() + 1}月${new Date(ts * 1000).getDate()}日`
  return Number(year) === new Date().getFullYear() ? `${md} ${time}` : `${year}年${md} ${time}`
}

/** 语音消息只渲染不录制：能播的只认这几种后缀，其余按「暂不支持」展示 */
export function isPlayableAudio(url?: string): boolean {
  const clean = String(url || '').split('?')[0].toLowerCase()
  return /\.(mp3|m4a|aac|wav|amr|ogg|webm)$/.test(clean)
}

/** 转账消息的正文是 JSON（金额/备注）；不是 JSON 就整段当备注 */
export function transferOf(text?: string): { amount: number; remark: string } {
  const raw = String(text || '')
  try {
    const parsed = JSON.parse(raw) as { amount?: number; remark?: string }
    if (parsed && typeof parsed === 'object') {
      return { amount: Number(parsed.amount || 0), remark: String(parsed.remark || '') }
    }
  } catch {
    /* 不是 JSON，走原文 */
  }
  return { amount: 0, remark: raw }
}
