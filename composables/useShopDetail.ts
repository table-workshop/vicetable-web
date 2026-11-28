interface ShopDetail {
  id: number
  title?: string
  imgurl?: string
  price?: number | string
  vipDiscount?: number | string
  status?: number
  sellNum?: number
  num?: number
  text?: string
  isMd?: number
  uid?: number
  smrz?: number
  lvrz?: number
  integral?: number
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
      ? await bff.get<{ code: number; data?: { name?: string; avatar?: string } }>('/SProUsers/userInfo', { key: shop.uid })
      : null
    return { shop, seller: owner?.data ?? null }
  }, { watch: [() => Number(auth.user?.uid || 0)] })

  // 上游明确说不存在 → 404；传输失败 → 502（useAsyncData 把 loader 的异常收进 error）
  if (error.value) throw createError({ statusCode: 502, statusMessage: '商品没取回来' })

  const shop = computed(() => data.value?.shop ?? null)
  const seller = computed(() => data.value?.seller ?? null)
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

  const vipPrice = computed(() => {
    const s = shop.value
    const price = Number(s?.price || 0)
    const off = Number(s?.vipDiscount || 1)
    if (!price || off >= 1) return 0
    return Math.floor(price * off)
  })

  return { shop, seller, html, vipPrice, pending }
}