/**
 * 网页端唯一的登录态入口。
 *
 * 用法：
 *   const auth = useAuth()
 *   auth.logged        // 已登录
 *   auth.user          // { uid, name, screenName, avatar, groupKey, isvip, assets, ... }
 *   auth.isVip         // 会员
 *   auth.isAdmin       // 站点管理员（administrator / editor）
 *   await auth.login({ name, password, remember })
 *   await auth.logout()          // 退出（后端 signOut + 清 cookie）
 *   await auth.remember()        // 用「记住登录」免密登回来
 *   await auth.forget()          // 退出并忘掉这台设备
 *   await auth.refresh()         // 强制回源刷新资料（改了昵称/等级后重拉）
 *
 * 为什么不再用 `useCookie('vt_token')`：它是 httpOnly，`document.cookie` 里没有，
 * 客户端一读就是 null —— 这正是之前「登录后点两下又变成未登录」的根因。
 * 现在登录态由服务端 `/api/auth/session` 统一给出，SSR 与客户端读的是同一份
 * `useState('auth')`，导航之间不会再翻转。
 */
import type { AuthUser } from '~/types/starpro'

interface AuthState {
  logged: boolean
  user: AuthUser | null
  remember: { name: string; avatar: string } | null
  /** 是否已经问过服务端（避免首屏把未登录闪一下） */
  ready: boolean
}

interface SessionPayload {
  logged?: boolean
  user?: AuthUser | null
  remember?: { name: string; avatar: string } | null
}

function blank(): AuthState {
  return { logged: false, user: null, remember: null, ready: false }
}

export function useAuth() {
  const state = useState<AuthState>('auth', blank)

  function apply(payload: SessionPayload | null) {
    state.value = {
      logged: Boolean(payload?.logged && payload?.user),
      user: payload?.user ?? null,
      remember: payload?.remember ?? null,
      ready: true
    }
  }

  type AuthFetch = <T>(url: string) => Promise<T>

  /** 服务端渲染时用 useRequestFetch 才能带上当前请求的 cookie */
  function pickFetch(): AuthFetch {
    // 与 useBff 相同：Nitro 路由重载会让 TS 5.9 类型比较爆栈。
    if (import.meta.server) return useRequestFetch() as unknown as AuthFetch
    return $fetch as unknown as AuthFetch
  }

  async function load(force = false): Promise<AuthState> {
    if (state.value.ready && !force) return state.value
    try {
      const f = pickFetch()
      const url = force ? '/api/auth/session?fresh=1' : '/api/auth/session'
      const res = await f<SessionPayload>(url)
      apply(res)
    } catch {
      // 网络抖一下不该把用户判成未登录：保留当前状态，只标记没就绪
      if (!state.value.ready) apply(null)
    }
    return state.value
  }

  /**
   * 登录接口已经把权威资料随响应带回来了，直接用它落状态：
   * 之后再 `void load(true)` 后台校准一次缓存，但不再让页面等着第三次回源 ——
   * 那一次要是抖动，会出现「登录成功却跳回登录页」。
   */
  async function adopt(user: AuthUser | null | undefined) {
    if (!user) return
    state.value = { logged: true, user, remember: state.value.remember, ready: true }
    // 后台校准（记住登录卡片、群组字段等以服务端快照为准），不阻塞跳转
    void load(true)
  }

  async function login(input: { name: string; password: string; remember?: boolean }) {
    const res = await $fetch<{ code: number; msg?: string; user?: AuthUser }>(
      '/api/auth/login',
      { method: 'POST', body: input }
    )
    if (res.code === 1) await adopt(res.user)
    return res
  }

  async function remember() {
    const res = await $fetch<{ code: number; msg?: string; user?: AuthUser }>('/api/auth/remember', {
      method: 'POST',
      body: { action: 'remember' }
    })
    if (res.code === 1) await adopt(res.user)
    return res
  }

  async function logout() {
    try {
      await $fetch('/api/auth/logout', { method: 'POST' })
    } catch {
      /* 上游失败也要把本地状态清掉 */
    }
    const keep = state.value.remember
    state.value = { ...blank(), ready: true, remember: keep }
  }

  /** 退出并回到首页：三个入口（布局 / 我的 / 登录页）原本各写一遍这两步 */
  async function signOut(to = '/') {
    await logout()
    await navigateTo(to)
  }
  /** 退出并忘掉这台设备：先真的登出（否则服务端会话还在，刷新又「登回来」） */
  async function forget() {
    await logout()
    try {
      await $fetch('/api/auth/remember', { method: 'POST', body: { action: 'forget' } })
    } catch {
      /* 同上 */
    }
    state.value = { ...blank(), ready: true }
  }

  async function refresh() {
    return load(true)
  }

  const logged = computed(() => state.value.logged)
  const user = computed(() => state.value.user)
  const isVip = computed(() => (state.value.user?.isvip ?? 0) > 0)
  const isAdmin = computed(() => {
    const g = (state.value.user?.groupKey || '').toLowerCase()
    return g === 'administrator' || g === 'editor'
  })

  /**
   * 用 reactive 包一层：模板里 `auth.logged` / `auth.user?.uid` 才能直接拿到值。
   * （如果把 ref 裸挂在对象上，模板里的 `auth.logged` 拿到的是 ref 对象本身，
   *   永远为真 —— 这正是首屏把未登录渲染成已登录的原因。）
   */
  return reactive({
    state,
    logged,
    user,
    isVip,
    isAdmin,
    ready: computed(() => state.value.ready),
    load,
    login,
    remember,
    logout,
    forget,
    signOut,
    refresh
  })
}
