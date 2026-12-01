/**
 * 后台「导航图标」接口：Sy_icon 表。
 *
 * 只做协议整理与过滤，不把后台 URL 直接透给模板：
 * 空值、相对路径、非 http(s) 的地址一律丢弃，由前端退回内置图标。
 */
interface UpstreamIcon {
  name?: unknown
  url?: unknown
  link?: unknown
}

export default defineCachedEventHandler(async () => {
  const base = String(useRuntimeConfig().starAdminUrl || '').replace(/\/+$/, '')
  if (!base) return []

  let payload: UpstreamIcon[] | Record<string, UpstreamIcon> | null = null
  try {
    const res = await $fetch<UpstreamIcon[] | Record<string, UpstreamIcon>>(
      `${base}/Plugins/sy_starpro/api.php?act=geticonimg`,
      { timeout: 5000 }
    )
    payload = res
  } catch {
    return []
  }

  const rows = Array.isArray(payload) ? payload : Object.values(payload || {})
  return rows
    .map((row) => ({
      name: String(row?.name || '').trim(),
      url: iconUrl(row?.url),
      link: String(row?.link || '').trim()
    }))
    .filter((row) => row.name)
}, {
  maxAge: 300,
  name: 'nav-icons',
  getKey: () => 'default'
})

function iconUrl(value: unknown): string {
  const raw = String(value || '').trim()
  if (!raw) return ''
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return ''
    if (!url.hostname) return ''
    return url.toString()
  } catch {
    return ''
  }
}
