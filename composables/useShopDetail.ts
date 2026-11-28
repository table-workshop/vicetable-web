interface ShopDetail {
  id: number
  title?: string
  imgurl?: string
  price?: number | string
  vipDiscount?: number | string
  num?: number
  sellNum?: number
  text?: string
  isMd?: number
  uid?: number
}

/** 卖家资料（`SProUsers/userInfo`），App 优先显示 `screenName` */
interface ShopSeller {
  name?: string
  screenName?: string
  avatar?: string
}

/**
 * 商品详情（App `pages/shop/shopinfo.vue`），接口是 `SProShop/shopInfo{key:sid}`。
 * 卖家资料单独取 `SProUsers/userInfo{key:uid}`，两件事互不依赖，所以分开拉。
 */
export async function useShopDetail(id: number) {
  const auth = useAuth()
  const bff = useBff()

  const { data, pending, error } = await useAsyncData('shop-' + id, async () => {
    const res = await bff.get<{ code: number; msg?: string; data?: ShopDetail }>('/SProShop/shopInfo', { key: id })
    if (!res) throw createError({ statusCode: 502, statusMessage: '商品没取回来' })
    if (res.code !== 1 || !res.data) return { shop: null, seller: null }
    const shop = res.data
    const owner = shop.uid
      ? await bff.get<{ code: number; data?: ShopSeller }>('/SProUsers/userInfo', { key: shop.uid })
      : null
    return { shop, seller: owner?.data ?? null }
  }, { watch: [() => Number(auth.user?.uid || 0)] })

  // 上游明确说不存在 → 404；传输失败 → 502（useAsyncData 把 loader 的异常收进 error）
  if (error.value) throw createError({ statusCode: 502, statusMessage: '商品没取回来' })

  const shop = computed(() => data.value?.shop ?? null)
  const seller = computed(() => data.value?.seller ?? null)
  const price = computed(() => Number(shop.value?.price || 0))

  const html = computed(() => {
    const s = shop.value
    if (!s?.text) return ''
    return renderRich(s.text, {
      isComment: false,
      isVip: Number(auth.user?.isvip || 0) > 0,
      isAuthor: Number(auth.user?.uid || 0) === Number(s.uid || 0),
      purview: 0,
      markdown: Number(s.isMd || 0) === 1
    })
  })

  /** App `shopinfo.vue` 只在 `isvip==1` 时按 `parseInt(price * vipDiscount)` 算折扣价 */
  const isVip = computed(() => Number(auth.user?.isvip || 0) > 0)
  const vipPrice = computed(() => {
    const off = Number(shop.value?.vipDiscount || 0)
    if (!isVip.value || !price.value || off <= 0 || off >= 1) return 0
    return Math.floor(price.value * off)
  })

  /** 卖家显示名：App 用 `screenName || name` */
  const sellerName = computed(() => seller.value?.screenName || seller.value?.name || '卖家')

  return { shop, seller, sellerName, price, html, vipPrice, pending }
}