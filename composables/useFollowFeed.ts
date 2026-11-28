import type { StarPost } from '~/types/starpro'

/** 每页条数与 App `pages/forum/followPost.vue` 的 `limit: 10` 一致 */
const FOLLOW_PAGE_SIZE = 10

/**
 * 关注动态取数，对齐 App `pages/forum/followPost.vue`：
 * `SProForum/followPosts{limit, page, order:'created'}`，返回 `{code, data: StarPost[]}`。
 * 关注关系由后端按 token 判定，网页端只按发布时间往下翻。
 */
export function useFollowFeed() {
  const auth = useAuth()
  const bff = useBff()

  return usePagedList<StarPost>({
    key: () => auth.user?.uid || 0,
    enabled: () => Boolean(auth.logged),
    pageSize: FOLLOW_PAGE_SIZE,
    fetch: async (page) => {
      const res = await bff.get<{ code: number; msg?: string; data?: StarPost[] }>('/SProForum/followPosts', {
        limit: FOLLOW_PAGE_SIZE,
        page,
        order: 'created'
      })
      if (res?.code !== 1) return { rows: [], msg: res?.msg || '关注动态没取回来，待会儿再试' }
      return { rows: Array.isArray(res.data) ? res.data : [] }
    }
  })
}