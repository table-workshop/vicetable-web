import type { StarSection } from '~/types/starpro'

/** App `pages/forum/section.vue:176` 一次取 50 条，没有翻页 */
const SECTION_LIMIT = 50

/** 父圈子 + 挂在它下面的子圈子；`sectionList` 返回的是平铺数组 */
export interface StarSectionGroup {
  parent: StarSection
  subList: StarSection[]
}

/**
 * 圈子总览：`SProForum/sectionList{limit:50,page:1}` 取平铺列表，
 * 再按父（`parent==0`）+ 子（`parent==父id`）分组。
 */
export function useSectionList() {
  const bff = useBff()

  const groups = ref<StarSectionGroup[]>([])
  const pending = ref(true)
  const note = ref('')

  function build(rows: StarSection[]): StarSectionGroup[] {
    const parents = rows.filter((row) => Number(row.parent) === 0)
    return parents.map((parent) => ({
      parent,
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

  return { groups, pending, note, load }
}