import type { StarUser } from '~/types/starpro'

/** App `pages/user/followList.vue` / `fanList.vue` 都是 limit 10 */
const FOLLOW_PAGE_SIZE = 10

interface FollowRow {
  userJson: StarUser
}

/**
 * 关注 / 粉丝列表，对齐 App `pages/user/{followList,fanList}.vue`：
 * 两页都收 `uid`（看谁的），只读展示点行进对方主页，列表里没有关注按钮。
 * App 的粉丝列表会带 token（`userInfo.token`，未登录传空串照样请求）；关注列表完全不带。
 * 这里粉丝页只在「看自己的」时才要求登录。
 */
export function useUserFollowList(kind: 'follow' | 'fan', targetUid = 0) {
  const auth = useAuth()
  const bff = useBff()

  const list = usePagedList<FollowRow>({
    key: () => `${kind}|${targetUid || Number(auth.user?.uid || 0)}`,
    enabled: () => (kind === 'fan' ? Boolean(targetUid) || Boolean(auth.logged) : true),
    pageSize: FOLLOW_PAGE_SIZE,
    fetch: async (page) => {
      const uid = targetUid || Number(auth.user?.uid || 0)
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