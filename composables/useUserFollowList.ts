import type { StarUser } from '~/types/starpro'

/** App `pages/user/followList.vue` / `fanList.vue` 都是 limit 10 */
const FOLLOW_PAGE_SIZE = 10

interface FollowRow {
  userJson: StarUser
}

/**
 * 关注 / 粉丝列表。App 两页只读展示（点行进对方主页），没有列表内关注按钮，
 * 这里同样只取数，不在列表里造关注动作。
 */
export function useUserFollowList(kind: 'follow' | 'fan') {
  const auth = useAuth()
  const bff = useBff()

  const list = usePagedList<FollowRow>({
    key: () => `${kind}|${Number(auth.user?.uid || 0)}`,
    enabled: () => Boolean(auth.logged),
    pageSize: FOLLOW_PAGE_SIZE,
    fetch: async (page) => {
      const uid = Number(auth.user?.uid || 0)
      const res =
        kind === 'follow'
          ? await bff.get<{ code: number; msg?: string; data?: FollowRow[] }>('/SProUsers/followList', {
              uid,
              limit: FOLLOW_PAGE_SIZE,
              page
            })
          : await bff.get<{ code: number; msg?: string; data?: FollowRow[] }>('/SProUsers/fanList', {
              touid: uid,
              limit: FOLLOW_PAGE_SIZE,
              page
            })
      if (res?.code !== 1) return { rows: [], msg: res?.msg || '列表没取回来，待会儿再试' }
      return { rows: (Array.isArray(res.data) ? res.data : []).filter((row) => row?.userJson) }
    }
  })

  return { list }
}