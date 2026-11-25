/**
 * 首屏就把登录态问清楚。
 *
 * 服务端跑一次 `/api/auth/session`（useRequestFetch 会带上当前请求的 cookie），
 * 结果进 `useState('auth')` 随 SSR payload 下发到客户端；客户端 hydrate 时
 * `ready` 已是 true，不会再发一次请求，也就不会出现「先显示未登录再跳成已登录」。
 */
export default defineNuxtPlugin(async () => {
  const auth = useAuth()
  await auth.load()
})
