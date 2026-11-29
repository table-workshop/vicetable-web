import type { StarSellOrder } from '~/types/starpro'

/** App `pages/user/sellorder.vue`：每页 8 条，`orderSellList` 不支持全量 */
const SELL_PAGE_SIZE = 8

/** App `getType(i)`：1 实体商品 / 2 源码 / 3 软件工具 / 4 付费阅读（与买到的订单文案不同） */
const SELL_TYPE = ['实体商品', '源码', '软件工具', '付费阅读'] as const

/**
 * 售出的订单（卖家侧），对齐 App `pages/user/sellorder.vue`：
 * `SProUserlog/orderSellList{limit:8,page}` 累加翻页，行里带买家的 `uid / userEmail / address`。
 */
export function useSellOrders() {
  const bff = useBff()

  const list = usePagedList<StarSellOrder>({
    key: () => 'sell-orders',
    pageSize: SELL_PAGE_SIZE,
    fetch: async (page) => {
      const res = await bff.get<{ code: number; msg?: string; data?: StarSellOrder[] }>(
        '/SProUserlog/orderSellList',
        { limit: SELL_PAGE_SIZE, page }
      )
      if (res?.code !== 1) return { rows: [], msg: res?.msg || '订单没取回来，稍后再试' }
      return { rows: Array.isArray(res.data) ? res.data : [] }
    }
  })

  const typeName = (type?: number) => SELL_TYPE[Number(type) - 1] || ''

  return {
    items: list.items,
    loading: list.loading,
    loaded: list.loaded,
    done: list.done,
    note: list.note,
    more: list.more,
    reload: list.reload,
    typeName
  }
}