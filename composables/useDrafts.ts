import type { StarPost } from '~/types/starpro'

/** App `pages/forum/draftList.vue` 每次取 10 条 */
const DRAFT_PAGE_SIZE = 10

/**
 * 帖子草稿箱，对齐 App `pages/forum/draftList.vue`：
 * `SProForum/draftList{limit,page}` 取自己的草稿，`SProForum/draftDelete{id}` 删一条。
 *
 * 草稿就是 `isDraft=1` 的帖子，列表行结构与 `StarPost` 相同；正文换行是 `||rn||`，
 * 展示前统一走 `richToText`/`clipText` 解码。
 */
export function useDrafts() {
  const bff = useBff()
  const auth = useAuth()
  const busyId = ref(0)
  const actionNote = ref('')

  const list = usePagedList<StarPost>({
    key: () => `drafts|${Number(auth.user?.uid || 0)}`,
    enabled: () => Boolean(auth.logged),
    pageSize: DRAFT_PAGE_SIZE,
    fetch: async (page) => {
      const res = await bff.get<{ code: number; msg?: string; data?: StarPost[] }>(
        '/SProForum/draftList',
        { limit: DRAFT_PAGE_SIZE, page }
      )
      if (res?.code !== 1) return { rows: [], msg: res?.msg || '草稿没取回来，待会儿再试' }
      return { rows: Array.isArray(res.data) ? res.data : [] }
    }
  })

  async function remove(post: StarPost) {
    if (busyId.value) return
    busyId.value = post.id
    actionNote.value = ''
    try {
      const res = await bff.get<{ code: number; msg?: string }>('/SProForum/draftDelete', { id: post.id })
      if (res?.code !== 1) {
        actionNote.value = res?.msg || '没删掉，再试一次'
        return
      }
      list.drop((row) => row.id === post.id)
      actionNote.value = res?.msg || '已删除'
    } finally {
      busyId.value = 0
    }
  }

  return { list, busyId, remove, note: actionNote }
}