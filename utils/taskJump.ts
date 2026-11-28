/**
 * 任务 jump 配置 → 网页路由。
 *
 * App `pages/user/task.vue` 的 `jumpTask()` 直接 `navigateTo(jump.value)`，值是 `/pages/...`；
 * 网页端路由体系不同，这里只做「已知页面」的等价映射，拿不准的一律返回 null，
 * 由调用方置灰（`title` 说明网页端还没有这一页），不伪装成能跳。
 */
import type { StarTaskJump } from '~/types/starpro'

/** 一对一映射：App 页面 → 网页路由 */
const STATIC_ROUTES: Record<string, string> = {
  '/pages/user/invite': '/me/invite',
  '/pages/user/inviteList': '/me/invite',
  '/pages/user/rebate': '/me/invite',
  '/pages/user/signin': '/me/signin',
  '/pages/user/assets': '/me/wallet',
  '/pages/user/userrecharge': '/me/wallet',
  '/pages/user/task': '/me/task',
  '/pages/user/userpost': '/me/posts',
  '/pages/user/usermark': '/me/marks',
  '/pages/user/order': '/me/orders',
  '/pages/user/sellorder': '/me/orders',
  '/pages/user/myshop': '/me/shop',
  '/pages/user/identify': '/me/identify',
  '/pages/user/identifyblue': '/me/identify',
  '/pages/user/fanList': '/me/fans',
  '/pages/user/followList': '/me/follows',
  '/pages/space/mySpace': '/me/moments',
  '/pages/edit/addPost': '/compose',
  '/pages/forum/draftList': '/me/drafts',
  '/pages/tabPage/user': '/me',
  '/pages/tabPage/index': '/',
  '/pages/home/index': '/'
}

/** 带参数的页面：`{ 参数名, 网页路径模板 }` */
const PARAM_ROUTES: Record<string, { param: string; to: (v: string) => string }> = {
  '/pages/forum/home': { param: 'section', to: (v) => `/section/${v}` },
  '/pages/forum/info': { param: 'id', to: (v) => `/post/${v}` },
  '/pages/contents/info': { param: 'cid', to: (v) => `/post/${v}` },
  '/pages/space/info': { param: 'id', to: (v) => `/space/${v}` },
  '/pages/contents/userinfo': { param: 'uid', to: (v) => `/user/${v}` },
  '/pages/shop/shopinfo': { param: 'id', to: (v) => `/shop/${v}` },
  '/pages/contents/search': { param: 'searchKey', to: (v) => `/search?q=${encodeURIComponent(v)}` }
}

export function webPathOfJump(jump?: StarTaskJump | null): string | null {
  const raw = String(jump?.value || '').trim()
  if (!raw || String(jump?.type || '').toLowerCase() === 'none') return null
  // 外部链接交给新标签页，不在这里映射
  if (/^https?:\/\//i.test(raw)) return raw

  const [pathname, search = ''] = raw.split('?')
  const hit = STATIC_ROUTES[pathname]
  if (hit) return hit

  const param = PARAM_ROUTES[pathname]
  if (!param) return null
  const value = new URLSearchParams(search).get(param.param)
  return value ? param.to(value) : null
}