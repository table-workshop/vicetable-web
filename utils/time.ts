/**
 * 站点时区（Asia/Shanghai）的时间拆分。
 * 服务端容器是 UTC，直接用 `getFullYear/getMonth/getDate` 会在凌晨差一天，
 * 而且 SSR 与浏览器算出来的日期不同会触发 hydration mismatch。
 *
 * 全站只在这里建 `Intl.DateTimeFormat`（日期与星期各一个实例）：日期分隔、消息时间、系统通知时间都从这份拆分拼，
 * 避免三处各写一遍格式化逻辑（时区/h23 细节各写一遍最容易出现「同一秒两个结果」）。
 */
const ZONE = 'Asia/Shanghai'

/**
 * 表单器只建一次：一屏 20 条消息的气泡时间 + 日期分隔行要问几十次日期，
 * 按调用新建 `Intl.DateTimeFormat` 每次都要重新初始化 ICU 数据。
 */
const DATE_TIME = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23'
})

/** 星期短名单独建一个实例（消息时间「周三 14:20」用），同样只建一次 */
const WEEKDAY = new Intl.DateTimeFormat('zh-CN', { timeZone: ZONE, weekday: 'short' })

interface ShanghaiParts {
  year: string
  month: string
  day: string
  hour: string
  minute: string
}

export function shanghaiDateTime(d: Date | number): ShanghaiParts {
  const date = typeof d === 'number' ? new Date(d * 1000) : d
  const parts = DATE_TIME.formatToParts(date)
  const at = (type: string) => parts.find((p) => p.type === type)?.value || ''
  return { year: at('year'), month: at('month'), day: at('day'), hour: at('hour'), minute: at('minute') }
}

/** 站点时区的「今年」 */
export function shanghaiYear(): string {
  return shanghaiDateTime(new Date()).year
}

/** 站点时区的星期（中文短名），消息时间「周三 14:20」用 */
export function shanghaiWeekday(ts: number): string {
  return WEEKDAY.format(new Date(ts * 1000))
}

/** 站点时区的绝对日期 `YYYY-MM-DD` */
export function shanghaiDay(ts: number): string {
  const { year, month, day } = shanghaiDateTime(ts)
  return `${year}-${month}-${day}`
}

/** 站点时区的「月-日 时:分」，排行榜刷新时间用 */
export function shanghaiMinute(ts: number): string {
  const { month, day, hour, minute } = shanghaiDateTime(ts)
  return `${month}-${day} ${hour}:${minute}`
}

/** 可选时间戳的「月-日 时:分」：订单行这类字段可能为空，统一在这里判空 */
export function stampMinute(ts?: number): string {
  return ts ? shanghaiMinute(ts) : ''
}

/** 站点时区的绝对时间 `YYYY-MM-DD 时:分`，聊天记录页用（对齐 App `history.vue` 的 formatDate） */
export function shanghaiFull(ts: number): string {
  const { year, month, day, hour, minute } = shanghaiDateTime(ts)
  return `${year}-${month}-${day} ${hour}:${minute}`
}