import type { FollowFeedItem } from '~/types/follow'

/** 关注流每页条数 */
const FOLLOW_PAGE_SIZE = 20

/**
 * 关注动态聚合：服务端会把关注用户的主题、动态、论坛回复合并后按 created 倒序返回。
 * 这里只负责分页与登录态，三类内容由页面分别渲染。
 */
export function useFollowFeed() {
  const auth = useAuth()
  const bff = useBff()
  const following = ref(0)

  const feed = usePagedList<FollowFeedItem>({
    key: () => auth.user?.uid || 0,
    enabled: () => Boolean(auth.logged),
    pageSize: FOLLOW_PAGE_SIZE,
    fetch: async (page) => {
      const res = await bff.get<{
        code?: number
        msg?: string
        data?: FollowFeedItem[]
        following?: number
      }>('/follow-feed', { page, limit: FOLLOW_PAGE_SIZE })
      if (res?.code !== 1) return { rows: [], msg: res?.msg || '关注动态没取回来，待会儿再试' }
      following.value = Number(res.following || 0)
      return { rows: Array.isArray(res.data) ? res.data : [] }
    }
  })

  return { ...feed, following }
}
