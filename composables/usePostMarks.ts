import type { StarPost } from '~/types/starpro'

/** App `pages/user/usermark.vue` 的帖子收藏每页 8 条 */
const MARK_PAGE_SIZE = 8

/**
 * 我的收藏（只做帖子，App 的「文章」版块网页端没有对应内容类型）。
 * `SProForum/postMarkList{limit,page}`，行内就是帖子本身。
 */
export function usePostMarks() {
  const auth = useAuth()
  const bff = useBff()

  const list = usePagedList<StarPost>({
    key: () => Number(auth.user?.uid || 0),
    enabled: () => Boolean(auth.logged),
    pageSize: MARK_PAGE_SIZE,
    fetch: async (page) => {
      const res = await bff.get<{ code: number; msg?: string; data?: StarPost[] }>('/SProForum/postMarkList', {
        limit: MARK_PAGE_SIZE,
        page
      })
      if (res?.code !== 1) return { rows: [], msg: res?.msg || '收藏没取回来，待会儿再试' }
      return { rows: Array.isArray(res.data) ? res.data : [] }
    }
  })

  return { list }
}