export type RouteSkeletonVariant =
  | 'home'
  | 'sections'
  | 'section'
  | 'post'
  | 'space'
  | 'feed'
  | 'follow'
  | 'rank'
  | 'shop'
  | 'product'
  | 'order'
  | 'orders'
  | 'me'
  | 'me-orders'
  | 'sellorders'
  | 'shop-mine'
  | 'me-list'
  | 'people'
  | 'wallet'
  | 'task'
  | 'signin'
  | 'invite'
  | 'vip'
  | 'verify'
  | 'messages'
  | 'groups'
  | 'system'
  | 'chat'
  | 'chat-info'
  | 'settings'
  | 'settings-list'
  | 'settings-form'
  | 'legal'
  | 'auth'
  | 'editor'
  | 'report'
  | 'search'
  | 'profile'
  | 'form'

const visible = ref(false)
const variant = ref<RouteSkeletonVariant>('form')

let active = false
let targetPath = ''
let startedAt = 0
let hideTimer: ReturnType<typeof setTimeout> | undefined
let generation = 0

const MIN_VISIBLE_MS = 420
const MIN_AFTER_NAV_MS = 80

function variantFor(rawPath: string): RouteSkeletonVariant {
  const path = rawPath !== '/' ? rawPath.replace(/\/+$/, '') : rawPath

  if (path === '/') return 'home'
  if (path === '/sections') return 'sections'
  if (/^\/section\/[^/]+\/moderators$/.test(path)) return 'people'
  if (/^\/section\/[^/]+$/.test(path)) return 'section'
  if (/^\/post\/[^/]+$/.test(path)) return 'post'
  if (/^\/space\/compose$/.test(path)) return 'editor'
  if (/^\/space\/[^/]+$/.test(path)) return 'space'
  if (/^\/user\/[^/]+$/.test(path)) return 'profile'

  if (path === '/moments') return 'feed'
  if (path === '/follow') return 'follow'
  if (path === '/rank' || path === '/rank/users') return 'rank'

  if (path === '/shop/compose') return 'editor'
  if (/^\/shop\/[^/]+\/order$/.test(path)) return 'order'
  if (/^\/shop\/[^/]+\/text$/.test(path)) return 'legal'
  if (/^\/shop\/[^/]+$/.test(path)) return 'product'
  if (path === '/shop') return 'shop'

  if (path === '/me') return 'me'
  if (path === '/me/wallet') return 'wallet'
  if (path === '/me/task') return 'task'
  if (path === '/me/signin') return 'signin'
  if (path === '/me/invite') return 'invite'
  if (path === '/me/buyvip') return 'vip'
  if (path === '/me/identify') return 'verify'
  if (/^\/me\/(?:follows|fans)$/.test(path)) return 'people'
  if (path === '/me/orders') return 'me-orders'
  if (path === '/me/sellorders') return 'sellorders'
  if (path === '/me/shop') return 'shop-mine'
  if (/^\/me\/(?:posts|moments|marks|drafts)$/.test(path)) return 'me-list'

  if (path === '/messages/groups') return 'groups'
  if (path === '/messages/system') return 'system'
  if (path === '/messages/inbox' || path === '/messages') return 'messages'
  if (/^\/chat\/[^/]+\/(?:info|history)$/.test(path)) return 'chat-info'
  if (/^\/chat\/[^/]+\/edit$/.test(path)) return 'editor'
  if (/^\/chat\/[^/]+$/.test(path)) return 'chat'

  if (/^\/settings\/(?:about|agreement|disclaimer|faq|privacy|privacy-policy)$/.test(path)) return 'legal'
  if (path === '/settings/security') return 'verify'
  if (/^\/settings\/(?:profile|notify)$/.test(path)) return 'settings-form'
  if (path === '/settings/input') return 'settings-list'
  if (path === '/settings') return 'settings'

  if (path === '/login' || path === '/register') return 'auth'
  if (path === '/compose') return 'editor'
  if (path === '/report') return 'report'
  if (path === '/search') return 'search'

  return 'form'
}

function clearHideTimer() {
  if (hideTimer) {
    clearTimeout(hideTimer)
    hideTimer = undefined
  }
}

export function useRouteSkeleton() {
  function start(path: string) {
    if (!import.meta.client) return
    if (active && targetPath === path) return

    active = true
    targetPath = path
    variant.value = variantFor(path)
    startedAt = performance.now()
    generation += 1
    clearHideTimer()

    if (!visible.value) visible.value = true
    document.documentElement.classList.add('route-loading')
  }

  function finish() {
    if (!import.meta.client || !active) return

    active = false
    const token = generation
    const elapsed = performance.now() - startedAt
    const delay = Math.max(MIN_AFTER_NAV_MS, MIN_VISIBLE_MS - elapsed)
    clearHideTimer()

    // 页面钩子触发时 DOM 可能还没完成这一帧的绘制，
    // 等两帧再撤掉骨架，避免旧页面在骨架消失后闪一下。
    const commit = () => {
      if (token !== generation || active) return

      hideTimer = setTimeout(() => {
        if (token !== generation || active) return
        hideTimer = undefined
        visible.value = false
        document.documentElement.classList.remove('route-loading')
      }, delay)
    }

    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => requestAnimationFrame(commit))
    } else {
      commit()
    }
  }

  return { visible, variant, start, finish }
}
