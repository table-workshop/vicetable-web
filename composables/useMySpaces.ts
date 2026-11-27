import type { StarSpace } from '~/types/starpro'

/** App `pages/space/mySpace.vue` 的四个页签 */
const MY_SPACE_TABS = [
  { type: 0, label: '图文' },
  { type: 1, label: '帖子分享' },
  { type: 2, label: '转发' },
  { type: 3, label: '动态评论' }
] as const

/** 每页 10 条，与 App 一致 */
const SPACE_PAGE_SIZE = 10

/**
 * 我的动态：`SProSpace/spaceList{searchParams:{status,uid},limit,page,order,isManage:1}`；
 * 删除 `SProSpace/spaceDelete{id}`。
 */
export function useMySpaces() {
  const auth = useAuth()
  const bff = useBff()
  const feedback = useFeedback()

  const type = ref<number>(MY_SPACE_TABS[0].type)
  const busyId = ref(0)

  const list = usePagedList<StarSpace>({
    key: () => `${Number(auth.user?.uid || 0)}|${type.value}`,
    enabled: () => Boolean(auth.logged),
    pageSize: SPACE_PAGE_SIZE,
    fetch: async (page) => {
      const searchParams = JSON.stringify({ status: String(type.value), uid: Number(auth.user?.uid || 0) })
      const res = await bff.get<{ code: number; msg?: string; data?: StarSpace[] }>('/SProSpace/spaceList', {
        searchParams,
        limit: SPACE_PAGE_SIZE,
        page,
        order: 'created',
        isManage: 1
      })
      if (res?.code !== 1) return { rows: [], msg: res?.msg || '动态没取回来，待会儿再试' }
      return { rows: Array.isArray(res.data) ? res.data : [] }
    }
  })

  async function remove(space: StarSpace) {
    if (busyId.value) return
    if (!import.meta.client || !window.confirm('确定要删除该动态吗')) return
    busyId.value = Number(space.id)
    try {
      const res = await bff.get<{ code: number; msg?: string }>('/SProSpace/spaceDelete', { id: space.id })
      feedback.note.value = res?.msg || (res?.code === 1 ? '删掉了' : '删除没成功')
      if (res?.code === 1) await list.reload()
    } finally {
      busyId.value = 0
    }
  }

  return { type, tabs: MY_SPACE_TABS, list, busyId, remove, note: feedback.note }
}