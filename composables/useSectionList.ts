import type { StarSection } from '~/types/starpro'

/** App `pages/forum/section.vue:176` 一次取 50 条，没有翻页 */
const SECTION_LIMIT = 50

/** 父圈子 + 挂在它下面的子圈子；`sectionList` 返回的是平铺数组 */
export interface StarSectionGroup {
  id: number
  name: string
  subList: StarSection[]
}

/**
 * 圈子总览，对齐 App `pages/forum/section.vue`：
 * `SProForum/sectionList{limit:50,page:1}` 取平铺列表 → 父（`parent==0`）+ 子（`parent==父id`）；
 * `SProForum/sectionFollow{sectionId,type}` 加入（type=1）/ 退出（type=0），完成后按服务端重取。
 */
export function useSectionList() {
  const bff = useBff()
  const auth = useAuth()
  const route = useRoute()

  const groups = ref<StarSectionGroup[]>([])
  const pending = ref(true)
  const busyId = ref(0)
  const note = ref('')

  function build(rows: StarSection[]): StarSectionGroup[] {
    const parents = rows.filter((row) => Number(row.parent) === 0)
    return parents.map((parent) => ({
      id: parent.id,
      name: parent.name,
      subList: rows.filter((row) => Number(row.parent) === parent.id)
    }))
  }

  async function load() {
    pending.value = true
    try {
      const res = await bff.get<{ code: number; msg?: string; data?: StarSection[] }>(
        '/SProForum/sectionList',
        { limit: SECTION_LIMIT, page: 1 }
      )
      if (res?.code !== 1) {
        note.value = res?.msg || '圈子没取回来，待会儿再试'
        return
      }
      groups.value = build(Array.isArray(res.data) ? res.data : [])
    } finally {
      pending.value = false
    }
  }

  /**
   * App 两处对 `sectionFollow` 的返回码判断相反（`forum/section.vue:282` 判 `code==0` 重取、
   * `forum/home.vue:916` 判 `code==1` 刷新），线上也拿不到成功样本（库中无可用账号）。
   * 这里不猜码：照 App 的做法把 msg 原样给出，再按服务端结果重取，行上的加入状态永远来自接口。
   */
  async function toggleFollow(section: StarSection) {
    if (!auth.logged) {
      await navigateTo('/login?from=' + encodeURIComponent(route.fullPath))
      return
    }
    if (busyId.value) return
    busyId.value = section.id
    note.value = ''
    try {
      const type = Number(section.isFollow || 0) === 1 ? 0 : 1
      const res = await bff.get<{ code: number; msg?: string }>('/SProForum/sectionFollow', {
        sectionId: section.id,
        type
      })
      note.value = res?.msg || '网络开小差了哦'
      await load()
    } finally {
      busyId.value = 0
    }
  }

  return { groups, pending, busyId, note, load, toggleFollow }
}