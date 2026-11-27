/**
 * 需要登录的页面统一用 `definePageMeta({ middleware: 'auth' })`。
 *
 * 放在中间件里而不是 setup 里做 `if (!auth.logged) await navigateTo(...)`：
 * SSR 下 setup 里的 navigateTo 只负责发跳转，后面的代码仍会继续执行，
 * 于是匿名访问照样去打接口（聊天页/资料页/系统通知页都踩过）。
 */
export default defineNuxtRouteMiddleware((to) => {
  const auth = useAuth()
  if (auth.logged) return
  return navigateTo('/login?from=' + encodeURIComponent(to.fullPath))
})