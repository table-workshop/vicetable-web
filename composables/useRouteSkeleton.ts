export type RouteSkeletonVariant = 'home' | 'detail' | 'hub' | 'profile' | 'chat' | 'form' | 'list'

const visible = ref(false)
const variant = ref<RouteSkeletonVariant>('list')

let active = false
let targetPath = ''
let startedAt = 0
let hideTimer: ReturnType<typeof setTimeout> | undefined
let generation = 0

const MIN_VISIBLE_MS = 420
const MIN_AFTER_NAV_MS = 80

function variantFor(path: string): RouteSkeletonVariant {
  if (path === '/') return 'home'
  if (/^\/post\/[^/]+/.test(path)) return 'detail'
  if (/^\/section\/[^/]+/.test(path)) return 'hub'
  if (/^\/space\/[^/]+/.test(path)) return 'detail'
  if (/^\/user\/[^/]+/.test(path)) return 'profile'
  if (path === '/me') return 'profile'
  if (/^\/(?:messages|chat|group)(?:\/|$)/.test(path)) return 'chat'
  if (/^\/(?:login|register|compose|settings|profile-edit)(?:\/|$)/.test(path)) return 'form'
  return 'list'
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
