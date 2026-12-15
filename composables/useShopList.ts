import type { StarShopRow } from '~/types/starpro'

/** App `pages/shop/shop.vue`：分类一次取 50 条、商品每页 6 条 */
const SHOP_TYPE_LIMIT = 50
const SHOP_PAGE_SIZE = 6
/** App 每次输入立即回源；网页加一小段防抖，避免逐字符打上游 */
const SEARCH_DEBOUNCE_MS = 250

/**
 * 商城列表：
 * - 分类 `SProShop/shopTypeList{limit:50,page:1}`，`parent==0` 为一级大类；
 * - 商品 `SProShop/shopList{searchParams:JSON{status:'1',isView:'1',sort?,subtype?},searchKey,limit:6,page}`；
 * - 接口返回 `total`，页面按页替换而不是追加。
 */
export function useShopList() {
  const bff = useBff()
  const types = useShopTypes()

  const keyword = ref('')
  const query = ref('')
  const sort = ref(0)
  const subtype = ref(0)

  const parents = types.parents
  const children = computed(() => (sort.value ? types.childrenOf(sort.value) : []))

  /**
   * 首屏数据在服务端通过 useAsyncData 加载。如果列表只放在组件局部 ref 里，
   * 客户端水合时拿不到服务端那一份，会先渲染空列表再补数据，触发 hydration mismatch。
   * 把需要参与首屏渲染的列表状态放进 Nuxt payload，保证 SSR 与客户端首帧一致。
   */
  const items = useState<StarShopRow[]>('shop-list:items', () => [])
  const page = useState<number>('shop-list:page', () => 1)
  const total = useState<number>('shop-list:total', () => 0)
  const loading = ref(false)
  const loaded = useState<boolean>('shop-list:loaded', () => false)
  const note = useState<string>('shop-list:note', () => '')

  const totalPages = computed(() => Math.max(1, Math.ceil(total.value / SHOP_PAGE_SIZE)))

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

  let seq = 0

  async function fetchPage(target: number): Promise<{ rows: StarShopRow[]; total: number; msg?: string }> {
    const searchParams: Record<string, string | number> = { status: '1', isView: '1' }
    if (sort.value) searchParams.sort = sort.value
    if (subtype.value) searchParams.subtype = subtype.value
    const res = await bff.get<{ code: number; msg?: string; data?: StarShopRow[]; total?: number; count?: number }>('/SProShop/shopList', {
      searchParams: JSON.stringify(searchParams),
      searchKey: query.value,
      limit: SHOP_PAGE_SIZE,
      page: target
    })
    if (res?.code !== 1) return { rows: [], total: 0, msg: res?.msg || '网络开小差了哦' }
    const rows = Array.isArray(res.data) ? res.data : []
    const reported = Number(res.total ?? res.count ?? 0)
    // 上游搜索无结果时仍返回旧的 total；count=0 且 data 为空按 0 处理。
    const total = rows.length === 0 && Number(res.count ?? 0) === 0 ? 0 : reported
    return { rows, total }
  }

  /** 重新取第一页：筛选条件变化时调用；失败保留旧列表 */
  async function reload() {
    const mine = ++seq
    const prevRows = items.value
    const prevPage = page.value
    const prevTotal = total.value
    note.value = ''
    loading.value = true
    if (!loaded.value) items.value = []
    try {
      const res = await fetchPage(1)
      if (mine !== seq) return
      loaded.value = true
      if (res.msg) {
        items.value = prevRows
        page.value = prevPage
        total.value = prevTotal
        note.value = res.msg
        return
      }
      items.value = res.rows
      page.value = 1
      total.value = res.total || res.rows.length
    } catch {
      if (mine === seq) note.value = '网络开小差了，请稍后重试'
    } finally {
      if (mine === seq) loading.value = false
    }
  }

  /** 翻到指定页：替换当前页内容，不追加 */
  async function goPage(next: number) {
    const target = Math.min(Math.max(1, next), totalPages.value)
    if (loading.value || target === page.value) return
    const mine = ++seq
    loading.value = true
    note.value = ''
    try {
      const res = await fetchPage(target)
      if (mine !== seq) return
      if (res.msg) {
        note.value = res.msg
        return
      }
      items.value = res.rows
      page.value = target
      total.value = res.total || res.rows.length
      await nextTick()
      document.getElementById('shop-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } catch {
      if (mine === seq) note.value = '网络开小差了，请稍后重试'
    } finally {
      if (mine === seq) loading.value = false
    }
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

  /** 清空搜索与分类，回到全部商品 */
  function resetFilters() {
    keyword.value = ''
    query.value = ''
    sort.value = 0
    subtype.value = 0
  }

  // 搜索词 / 分类变化：回到第一页
  watch(
    () => `${query.value}|${sort.value}|${subtype.value}`,
    () => void reload()
  )

  /** 首屏：分类与第一页并行取 */
  async function load() {
    await Promise.all([types.load(SHOP_TYPE_LIMIT), reload()])
  }

  return {
    keyword,
    query,
    categoriesNote: types.note,
    parents,
    children,
    sort,
    subtype,
    items,
    page,
    total,
    totalPages,
    loading,
    loaded,
    note,
    pickSort,
    pickSubtype,
    resetFilters,
    goPage,
    load
  }
}
