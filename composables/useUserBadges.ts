/**
 * 评论/回复里的 `userJson` 往往只有基础字段，`lvrz`、`lvrzName` 要单独查 `SProUsers/userInfo{key}`。
 * 这里按 uid 缓存，避免同屏多个评论重复请求；SSR 与 CSR 都走 `/api` 反代。
 */
interface UserBadgeInfo {
  lvrz: number
  lvrzName: string
  name: string
  screenName: string
}

export function useUserBadges() {
  const bff = useBff()
  const cache = useState<Record<string, UserBadgeInfo>>('user-badge-cache', () => ({}))
  const pending = new Map<number, Promise<void>>()

  async function fetchOne(uid: number) {
    const res = await bff.get<{
      code?: number
      data?: { lvrz?: number; lvrzName?: string; name?: string; screenName?: string }
    }>('/SProUsers/userInfo', { key: uid })
    if (res?.code !== 1) return
    cache.value[String(uid)] = {
      lvrz: Number(res.data?.lvrz || 0),
      lvrzName: String(res.data?.lvrzName || ''),
      name: String(res.data?.name || ''),
      screenName: String(res.data?.screenName || '')
    }
  }

  async function ensure(uids: Array<number | string | null | undefined>) {
    const list = [...new Set(uids.map(Number).filter((uid) => Number.isFinite(uid) && uid > 0))]
    const tasks = list.map((uid) => {
      if (cache.value[String(uid)]) return Promise.resolve()
      const running = pending.get(uid)
      if (running) return running
      const task = fetchOne(uid).finally(() => pending.delete(uid))
      pending.set(uid, task)
      return task
    })
    await Promise.all(tasks)
  }

  function info(uid: number | string | null | undefined) {
    return cache.value[String(Number(uid) || 0)] || null
  }

  /**
   * @ 提及的展示名：screenName（用户设置的名字）优先，其次 name（账号）。
   * 两者都没有才退回「用户{uid}」，绝不能让 uid 顶替有名字的人。
   */
  function displayName(uid: number | string | null | undefined) {
    const id = Number(uid) || 0
    if (!id) return ''
    const info = cache.value[String(id)]
    const label = String(info?.screenName || info?.name || '').trim()
    return label || `用户${id}`
  }

  return { ensure, info, displayName }
}
