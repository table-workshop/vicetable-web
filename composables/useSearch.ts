import type { StarList, StarPost, StarSpace, StarUser } from '~/types/starpro'

/** 搜索页的三个页签，顺序对齐 App `pages/contents/search.vue:113-136`（帖子 / 动态 / 用户） */
export const SEARCH_TABS = [
  { key: 'post', label: '帖子' },
  { key: 'space', label: '动态' },
  { key: 'user', label: '用户' }
] as const

export type SearchTab = (typeof SEARCH_TABS)[number]['key']

/**
 * 搜索页三份列表。App 是三套请求、各自分页，切页签只取当前那套：
 * - 帖子 `SProForum/postList` `{status:'1'}` limit 15
 * - 动态 `SProSpace/spaceList` `{status:1}` limit 10
 * - 用户 `SProUsers/userList` 无 searchParams，limit 15
 * 全部带 `order:'created'` 与 `searchKey`（后端按标题/昵称匹配，正文不参与）。
 */
export function useSearch() {
  const route = useRoute()
  const bff = useBff()

  const q = computed(() => String(route.query.q || '').trim())
  const tab = ref<SearchTab>('post')

  /** 一次搜索只取一次首屏：切回来不重取，改词才重取 */
  function fetchRows<T>(path: string, page: number, params: Record<string, unknown>, limit: number) {
    return bff
      .get<StarList<T>>(path, {
        ...(Object.keys(params).length ? { searchParams: JSON.stringify(params) } : {}),
        limit,
        page,
        order: 'created',
        searchKey: q.value
      })
      .then((res) => (res?.code === 1 ? { rows: res.data || [] } : { rows: [], msg: res?.msg || '没搜到' }))
  }

  const posts = usePagedList<StarPost>({
    key: () => 'post|' + q.value,
    enabled: () => Boolean(q.value) && tab.value === 'post',
    pageSize: 15,
    fetch: (page) => fetchRows<StarPost>('/SProForum/postList', page, { status: '1' }, 15)
  })

  const spaces = usePagedList<StarSpace>({
    key: () => 'space|' + q.value,
    enabled: () => Boolean(q.value) && tab.value === 'space',
    pageSize: 10,
    fetch: (page) => fetchRows<StarSpace>('/SProSpace/spaceList', page, { status: 1 }, 10)
  })

  const users = usePagedList<StarUser>({
    key: () => 'user|' + q.value,
    enabled: () => Boolean(q.value) && tab.value === 'user',
    pageSize: 15,
    fetch: (page) => fetchRows<StarUser>('/SProUsers/userList', page, {}, 15)
  })

  /** 当前页签那份列表；未取过就取首屏（key 变化时的 reload 被 enabled 拦掉了） */
  function listOf(key: SearchTab) {
    return key === 'space' ? spaces : key === 'user' ? users : posts
  }
  watch(tab, (next) => {
    const list = listOf(next)
    // 非当前页签在 key 变化时被 enabled 拦成「空跑」，page 仍是 0，切过来才补首屏
    if (q.value && list.page.value === 0) void list.reload()
  })
  // 改关键词：当前页签重取，其它页签的 loaded 复位交给 key 监听（enabled=false 时直接空跑）
  watch(q, () => {
    if (q.value) void listOf(tab.value).reload()
  })

  return { q, tab, posts, spaces, users }
}