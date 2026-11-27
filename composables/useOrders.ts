import { computed } from 'vue'
import { useBff } from '~/composables/useBff'
import { useAuth } from '~/composables/useAuth'

/** App `pages/user/order.vue`：一次拉全量订单，不分页（接口不接 page） */
export interface OrderShop {
  id?: number
  type?: number
  title?: string
  price?: number | string
  uid?: number
  cid?: number
}

export interface OrderRow {
  id: number
  created?: number
  shopInfo?: OrderShop | null
}

const GOODS_TYPE = ['商城商品', '源码', '软件工具', '付费内容'] as const

export function useOrders() {
  const bff = useBff()
  const auth = useAuth()

  const rows = ref<OrderRow[]>([])
  const loading = ref(false)
  const loaded = ref(false)
  const note = ref('')

  async function load() {
    if (!auth.logged) {
      rows.value = []
      loaded.value = false
      note.value = ''
      return
    }
    loading.value = true
    note.value = ''
    try {
      const res = await bff.get<{ code: number; msg?: string; data?: OrderRow[] }>('/SProUserlog/orderList')
      if (res?.code !== 1) {
        rows.value = []
        note.value = res?.msg || '订单没取回来，稍后再试'
        return
      }
      rows.value = Array.isArray(res.data) ? res.data : []
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  /** App `getType(i)`：1 商城商品 / 2 源码 / 3 软件工具 / 4 付费内容 */
  const typeName = (type?: number) =>
    type && GOODS_TYPE[type - 1] ? GOODS_TYPE[type - 1] : '订单'

  const empty = computed(() => loaded.value && rows.value.length === 0)

  return { rows, loading, loaded, note, empty, load, typeName }
}