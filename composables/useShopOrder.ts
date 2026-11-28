interface OrderShop {
  id?: number
  title?: string
  imgurl?: string
  price?: number
  vipDiscount?: string
  num?: number
}

interface OrderWallet {
  assets?: number
}

/**
 * 确认订单（App `pages/shop/orderpay.vue`）。
 *
 * - 商品：`SProShop/shopInfo{key:sid}`，摊平实体（没有 code/data 外壳），用 `id` 判存在。
 * - 钱包：`SProUsers/userStatus` 的 `assets`（App 也是只取这一项）。
 * - 下单：`SProShop/buyShop{sid}`，成功 `code=1` 后回我的订单。
 *
 * App 的「设置收货地址」是条死链：`buyShop` 里读了 `users.getAddress()` 却从不校验，
 * 也从不会回「购买实体商品前，需要先设置收货地址」，所以网页端不放这个按钮。
 */
export async function useShopOrder(id: number) {
  const auth = useAuth()
  const bff = useBff()
  const feedback = useFeedback()

  const { data, pending, error } = await useAsyncData('shop-order-' + id, async () => {
    const [shopRes, meRes] = await Promise.all([
      bff.get<OrderShop>('/SProShop/shopInfo', { key: id }),
      bff.get<{ code: number; data?: OrderWallet }>('/SProUsers/userStatus')
    ])
    if (!shopRes) throw createError({ statusCode: 502, statusMessage: '订单没取回来' })
    return {
      shop: shopRes.id ? shopRes : null,
      assets: meRes?.code === 1 ? Number(meRes.data?.assets || 0) : 0
    }
  }, { watch: [() => Number(auth.user?.uid || 0)] })

  if (error.value) throw createError({ statusCode: 502, statusMessage: '订单没取回来' })

  const shop = computed(() => data.value?.shop ?? null)
  const assets = computed(() => data.value?.assets ?? 0)
  const price = computed(() => Number(shop.value?.price || 0))
  const isVip = computed(() => Number(auth.user?.isvip || 0) > 0)
  const vipPrice = computed(() => {
    const off = Number(shop.value?.vipDiscount || 0)
    if (!isVip.value || !price.value || off <= 0 || off >= 1) return 0
    return Math.floor(price.value * off)
  })

  async function buy() {
    await feedback.run(async () => {
      const res = await bff.get<{ code?: number; msg?: string }>('/SProShop/buyShop', { sid: id })
      if (res?.code !== 1) {
        feedback.note.value = res?.msg || '购买没成功'
        return
      }
      await navigateTo('/me/orders')
    })
  }

  return { shop, assets, price, vipPrice, pending, busy: feedback.busy, note: feedback.note, buy }
}