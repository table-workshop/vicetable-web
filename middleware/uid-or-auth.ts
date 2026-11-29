/**
 * 关注/粉丝列表：带 uid 是看别人，匿名也能看；不带 uid 是看自己，必须登录。
 */
export default defineNuxtRouteMiddleware((to) => {
  if (to.query.uid) return
  const auth = useAuth()
  if (auth.logged) return
  return navigateTo('/login?from=' + encodeURIComponent(to.fullPath))
})
