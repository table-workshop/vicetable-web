/**
 * 登录成功后回哪儿。
 *
 * 优先级：`?from=`（跳登录时带上的原始路径）→ `document.referrer`（整页打开登录页的情况）→ 首页。
 * 只接受当前 origin 下的站内路径；反斜杠、控制字符、双斜杠、`/login` 与 `/api` 都拒绝。
 */
function internal(raw: unknown, origin: string): string {
  const path = typeof raw === 'string' ? raw : ''
  if (!path || /[\u0000-\u001f\u007f\\]/.test(path)) return ''
  if (!path.startsWith('/') || path.startsWith('//')) return ''
  if (/^\/%2f|^\/%5c/i.test(path)) return ''

  let url: URL
  try {
    url = new URL(path, origin || 'https://internal.invalid')
  } catch {
    return ''
  }
  if (origin && url.origin !== origin) return ''
  if (url.pathname === '/login' || url.pathname.startsWith('/login/')) return ''
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return ''
  return url.pathname + url.search + url.hash
}

export function loginTarget(from: unknown, origin: string, referrer: string): string {
  const raw = Array.isArray(from) ? from[0] : from
  const target = internal(raw, origin)
  if (target) return target

  if (origin && referrer) {
    try {
      const ref = new URL(referrer)
      if (ref.origin === origin) {
        const rest = internal(ref.pathname + ref.search + ref.hash, origin)
        if (rest) return rest
      }
    } catch {
      return '/'
    }
  }
  return '/'
}