/**
 * 我的店铺，对齐 App `pages/user/myshop.vue`：
 * `SProShop/shopList{searchParams:JSON{uid,type:1},limit:6,page}`，每页 6 条；
 * 删除 `SProShop/deleteShop{id}`（GET）。
 */
export interface ShopRow {
  id: number
  title?: string
  imgurl?: string
  price?: number | string
  vipDiscount?: number | string
  status?: number
  sellNum?: number
  num?: number
}

const SHOP_PAGE_SIZE = 6

export function useMyShops() {
  const auth = useAuth()
  const bff = useBff()

  const busyId = ref(0)

  const list = usePagedList<ShopRow>({
    key: () => Number(auth.user?.uid || 0),
    enabled: () => Boolean(auth.logged),
    pageSize: SHOP_PAGE_SIZE,
    fetch: async (page) => {
      const uid = Number(auth.user?.uid || 0)
      if (!uid) return { rows: [], msg: '先登录再看店铺' }
      const res = await bff.get<{ code: number; msg?: string; data?: ShopRow[] }>('/SProShop/shopList', {
        searchParams: JSON.stringify({ uid, type: 1 }),
        limit: SHOP_PAGE_SIZE,
        page
      })
      if (res?.code !== 1) return { rows: [], msg: res?.msg || '店铺没取回来，待会儿再试' }
      return { rows: Array.isArray(res.data) ? res.data : [] }
    }
  })

  async function remove(row: ShopRow) {
    if (busyId.value) return
    if (!window.confirm('确定要删除该商品吗？')) return
    busyId.value = Number(row.id)
    try {
      const res = await bff.get<{ code: number; msg?: string }>('/SProShop/deleteShop', { id: row.id })
      if (res?.code !== 1) {
        list.note.value = res?.msg || '删除没成功，稍后再试'
        return
      }
      list.drop((r) => Number(r.id) === Number(row.id))
      list.note.value = res.msg || '已删除'
    } finally {
      busyId.value = 0
    }
  }

  return { list, busyId, remove }
}