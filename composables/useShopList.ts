import type { StarShopCategory, StarShopRow } from '~/types/starpro'

/** App `pages/shop/shop.vue`：分类一次取 50 条、商品每页 6 条 */
const SHOP_TYPE_LIMIT = 50
const SHOP_PAGE_SIZE = 6
/** App 每次输入立即回源；网页加一小段防抖，避免逐字符打上游 */
const SEARCH_DEBOUNCE_MS = 250

/**
 * 商城列表，对齐 App `pages/shop/shop.vue`：
 * - 分类 `SProShop/shopTypeList{limit:50,page:1}`，`parent==0` 为一级大类；
 * - 商品 `SProShop/shopList{searchParams:JSON{status:'1',isView:'1',sort?,subtype?},searchKey,limit:6,page}`；
 * - `sort` 是大类 id、`subtype` 是子类 id，为 0 时不出现在 searchParams 里（App `removeObjectEmptyKey`）。
 *
 * 页面只拿状态与选择动作；分页、失败提示由 `usePagedList` 管。
 */
export function useShopList() {
  const bff = useBff()

  const categories = ref<StarShopCategory[]>([])
  const categoriesNote = ref('')
  const keyword = ref('')
  const query = ref('')
  const sort = ref(0)
  const subtype = ref(0)

  const parents = computed(() => categories.value.filter((row) => Number(row.parent) === 0))
  const children = computed(() =>
    categories.value.filter((row) => Number(row.parent) === Number(sort.value))
  )

  let timer: ReturnType<typeof setTimeout> | null = null
  watch(keyword, (next) => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      query.value = next.trim()
    }, SEARCH_DEBOUNCE_MS)
  })
  onScopeDispose(() => {
    if (timer) clearTimeout(timer)
  })

  const list = usePagedList<StarShopRow>({
    key: () => `${query.value}|${sort.value}|${subtype.value}`,
    pageSize: SHOP_PAGE_SIZE,
    fetch: async (page) => {
      const searchParams: Record<string, string | number> = { status: '1', isView: '1' }
      if (sort.value) searchParams.sort = sort.value
      if (subtype.value) searchParams.subtype = subtype.value
      const res = await bff.get<{ code: number; msg?: string; data?: StarShopRow[] }>('/SProShop/shopList', {
        searchParams: JSON.stringify(searchParams),
        searchKey: query.value,
        limit: SHOP_PAGE_SIZE,
        page
      })
      if (res?.code !== 1) return { rows: [], msg: res?.msg || '网络开小差了哦' }
      return { rows: Array.isArray(res.data) ? res.data : [] }
    }
  })

  async function loadCategories() {
    const res = await bff.get<{ code: number; msg?: string; data?: StarShopCategory[] }>(
      '/SProShop/shopTypeList',
      { limit: SHOP_TYPE_LIMIT, page: 1 }
    )
    if (res?.code !== 1) {
      categoriesNote.value = res?.msg || '分类没取回来，待会儿再试'
      return
    }
    categories.value = Array.isArray(res.data) ? res.data : []
  }

  /** 切换大类：子类归零；`id` 为 0 表示「全部大类」 */
  function pickSort(id: number) {
    sort.value = id
    subtype.value = 0
  }

  /** 切换子类：`id` 为 0 表示「全部」 */
  function pickSubtype(id: number) {
    subtype.value = id
  }

  /** 首屏：分类与第一页并行取 */
  async function load() {
    await Promise.all([loadCategories(), list.reload()])
  }

  return {
    keyword,
    categoriesNote,
    parents,
    children,
    sort,
    subtype,
    items: list.items,
    loading: list.loading,
    loaded: list.loaded,
    done: list.done,
    note: list.note,
    more: list.more,
    pickSort,
    pickSubtype,
    load
  }
}