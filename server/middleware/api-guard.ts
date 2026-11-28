/**
 * 同源闸门：上游不少写操作是 GET（删帖、购买、关注、改资料……），
 * 所以不能只拦非安全方法，否则跨站链接就能借 cookie 改状态。
 *
 * 浏览器跨站请求一定会带 `Sec-Fetch-Site: cross-site`（顶层导航也带），
 * 或至少带一个不同源的 Origin；curl / SSR 内部调用通常两者都没有，继续放行。
 */
export default defineEventHandler((event) => {
  if (!event.path.startsWith('/api/')) return

  const site = getHeader(event, 'sec-fetch-site')
  if (site && site !== 'same-origin' && site !== 'none') {
    throw createError({ statusCode: 403, statusMessage: 'Cross-site request blocked' })
  }

  const origin = getHeader(event, 'origin')
  // 老浏览器可能既没有 Sec-Fetch-Site 也没有 Origin：退一步看 Referer，
  // 跨站导航过来的写操作同样要挡住（Lax cookie 只挡 POST，挡不住顶层 GET 链接）。
  const referer = getHeader(event, 'referer')
  const source = origin || (referer ? referer.split('/').slice(0, 3).join('/') : '')
  if (!source) return
  const host = getHeader(event, 'host')
  if (!host) throw createError({ statusCode: 403, statusMessage: 'Origin rejected' })
  const forwarded = getHeader(event, 'x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase()
  const allowed = new Set([`https://${host}`, `http://${host}`])
  if (forwarded) allowed.add(`${forwarded}://${host}`)
  if (!allowed.has(source)) throw createError({ statusCode: 403, statusMessage: 'Origin rejected' })
})