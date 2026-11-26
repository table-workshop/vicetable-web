/**
 * 站点时区（Asia/Shanghai）的日期拆分。
 * 服务端容器是 UTC，直接用 `getFullYear/getMonth/getDate` 会在凌晨差一天，
 * 而且 SSR 与浏览器算出来的日期不同会触发 hydration mismatch。
 */
const ZONE = 'Asia/Shanghai'

export function shanghaiParts(d: Date | number): { year: string; month: string; day: string } {
  const date = typeof d === 'number' ? new Date(d * 1000) : d
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date)
  const at = (type: string) => parts.find((p) => p.type === type)?.value || ''
  return { year: at('year'), month: at('month'), day: at('day') }
}

/** 站点时区的「今年」 */
export function shanghaiYear(): string {
  return shanghaiParts(new Date()).year
}
