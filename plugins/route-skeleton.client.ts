import { START_LOCATION } from 'vue-router'

/**
 * 全站路由骨架屏：
 * - 点击站内链接时先显示，避免等页面数据返回才出现加载态
 * - 前进/后退和程序化跳转由路由守卫兜底
 * - 路由确认后至少保留一小段时间，避免骨架一闪而过
 */
export default defineNuxtPlugin(() => {
  const router = useRouter()
  const nuxtApp = useNuxtApp()
  const skeleton = useRouteSkeleton()

  function isPlainLeftClick(event: MouseEvent) {
    return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
  }

  function onClick(event: MouseEvent) {
    if (!isPlainLeftClick(event) || event.defaultPrevented) return

    const target = event.target
    if (!(target instanceof Element)) return

    const anchor = target.closest<HTMLAnchorElement>('a[href]')
    if (!anchor) return
    if (anchor.target && anchor.target !== '_self') return
    if (anchor.hasAttribute('download')) return

    const href = anchor.getAttribute('href')
    if (!href || href.startsWith('#')) return

    const url = new URL(anchor.href, window.location.href)
    if (url.origin !== window.location.origin) return
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return
    if (url.pathname === window.location.pathname) return

    skeleton.start(url.pathname)
  }

  function onPopState() {
    const path = window.location.pathname
    if (path !== router.currentRoute.value.path) skeleton.start(path)
  }

  document.addEventListener('click', onClick, true)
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
