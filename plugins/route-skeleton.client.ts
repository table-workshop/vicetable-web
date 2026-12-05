import { START_LOCATION } from 'vue-router'

/**
 * 全站路由骨架屏：
 * - 由路由守卫统一触发，只有真正发生导航时才显示
 * - 前进/后退由 popstate 兜底
 * - 路由确认后至少保留一小段时间，避免骨架一闪而过
 *
 * 不在 document 的 click 捕获阶段抢先显示：消息抽屉等组件里有
 * `preventDefault()` 的就地交互，它们不会导航，抢先显示会让骨架卡住。
 */
export default defineNuxtPlugin(() => {
  const router = useRouter()
  const nuxtApp = useNuxtApp()
  const skeleton = useRouteSkeleton()

  function onPopState() {
    const path = window.location.pathname
    if (path !== router.currentRoute.value.path) skeleton.start(path)
  }

  window.addEventListener('popstate', onPopState)

  router.beforeEach((to, from) => {
    if (from === START_LOCATION) return
    if (to.path !== from.path) skeleton.start(to.path)
  })

  router.afterEach((to, from, failure) => {
    if (from === START_LOCATION) return
    // 成功导航由 page:finish 结束；它在新页面挂载并完成 nextTick 后触发。
    // 只有导航失败/中止时才在这里兜底，避免旧页面先闪一下。
    if (failure) skeleton.finish()
  })

  nuxtApp.hook('page:finish', () => skeleton.finish())

  router.onError(() => skeleton.finish())
})
