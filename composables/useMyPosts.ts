import type { StarPost } from '~/types/starpro'

/** 我的帖子页的三个页签与 App 完全一致：0 待审核 / 2 已锁定 / 1 已发布 */
const MY_POST_TABS = [
  { status: 0, label: '待审核' },
  { status: 2, label: '已锁定' },
  { status: 1, label: '已发布' }
] as const

/** App `pages/forum/myPost.vue:159-171` 的状态匹配：接口偶发忽略 status 时前端按同口径过滤 */
function matchStatus(post: StarPost, status: number): boolean {
  if (!post) return false
  const raw = (post as StarPost & { status?: number | string }).status
  const n = Number(raw)
  if (!Number.isNaN(n) && String(raw ?? '').trim() !== '') return n === status
  const aliases: Record<number, string[]> = {
    0: ['waiting', 'pending'],
    1: ['publish', 'published'],
    2: ['locked', 'hidden', 'private']
  }
  return (aliases[status] || []).includes(String(raw ?? '').toLowerCase())
}

/**
 * 「我的帖子」取数与删除，对齐 App `pages/forum/myPost.vue`：
 *  `SProForum/postList{searchParams:{status,authorId},limit,page,order:'created',searchKey}`
 *  `SProForum/postDelete{id}`（GET）。
 */
export function useMyPosts() {
  const auth = useAuth()
  const bff = useBff()
  const feedback = useFeedback()

  const status = ref<number>(MY_POST_TABS[0].status)
  const search = ref('')
  const applied = ref('')

  let searchTimer: ReturnType<typeof setTimeout> | null = null
  watch(search, (v) => {
    if (searchTimer) clearTimeout(searchTimer)
    searchTimer = setTimeout(() => {
      applied.value = v.trim()
    }, 350)
  })
  onScopeDispose(() => {
    if (searchTimer) clearTimeout(searchTimer)
  })

  const list = usePagedList<StarPost>({
    key: () => `${auth.user?.uid || 0}|${status.value}|${applied.value}`,
    enabled: () => Boolean(auth.logged),
    pageSize: 10,
    fetch: async (page) => {
      const params: Record<string, string | number> = {
        status: String(status.value),
        authorId: Number(auth.user?.uid || 0)
      }
      const res = await bff.get<{ code: number; msg?: string; data?: StarPost[] }>('/SProForum/postList', {
        searchParams: JSON.stringify(params),
        limit: 10,
        page,
        order: 'created',
        ...(applied.value ? { searchKey: applied.value } : {})
      })
      if (res?.code !== 1) return { rows: [], msg: res?.msg || '帖子没取回来，待会儿再试' }
      const rows = (Array.isArray(res.data) ? res.data : []).filter((p) => matchStatus(p, status.value))
      return { rows }
    }
  })

  const busyId = ref(0)

  /** 删除一篇（App 同样先二次确认，成功后重取当前页） */
  async function remove(post: StarPost) {
    if (busyId.value) return
    if (!import.meta.client || !window.confirm('确定要删除该帖子吗')) return
    busyId.value = Number(post.id)
    try {
      const res = await bff.get<{ code: number; msg?: string }>('/SProForum/postDelete', { id: post.id })
      feedback.note.value = res?.msg || (res?.code === 1 ? '删掉了' : '删除没成功')
      if (res?.code === 1) await list.reload()
    } finally {
      busyId.value = 0
    }
  }

  return { status, search, tabs: MY_POST_TABS, list, busyId, remove, note: feedback.note }
}