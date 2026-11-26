/**
 * 登录成功后回哪儿。
 *
 * 优先级：`?from=`（跳登录时带上的原始路径）→ `document.referrer`（整页打开登录页的情况）→ 首页。
 * `?from=` 必须是站内路径：`//evil.com` 这类协议相对地址会被当成外链挡掉。
 */
function internal(path: string): boolean {
  return path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/login')
}

export function loginTarget(from: unknown, origin: string, referrer: string): string {
  const raw = Array.isArray(from) ? from[0] : from
  const path = typeof raw === 'string' ? raw : ''
  if (internal(path)) return path

  if (origin && referrer.startsWith(origin)) {
    const rest = referrer.slice(origin.length)
    if (internal(rest)) return rest
  }
  return '/'
}
