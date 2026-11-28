/**
 * 购后内容（App `pages/shop/shoptext.vue`）：同一个 `SProShop/shopInfo{key:sid}`，
 * 买家身份下才回 `value`（卖家看到的是自己商品的 `text`）。这里只取内容，不重复展示商品信息。
 */
interface ShopText {
  id?: number
  title?: string
  value?: string
  isMd?: number
}

export async function useShopText(id: number) {
  const auth = useAuth()
  const bff = useBff()

  const { data, pending, error } = await useAsyncData('shop-text-' + id, async () => {
    const res = await bff.get<{ code: number; msg?: string; data?: ShopText }>('/SProShop/shopInfo', { key: id })
    if (!res) throw createError({ statusCode: 502, statusMessage: '内容没取回来' })
    if (res.code !== 1 || !res.data) return { title: '', html: '' }
    const row = res.data
    const html = row.value
      ? renderRich(row.value, {
          isComment: false,
          isVip: Number(auth.user?.isvip || 0) > 0,
          isAuthor: false,
          purview: 0,
          markdown: Number(row.isMd || 0) === 1
        })
      : ''
    return { title: row.title || '', html }
  }, { watch: [() => Number(auth.user?.uid || 0)] })

  if (error.value) throw createError({ statusCode: 502, statusMessage: '内容没取回来' })

  const title = computed(() => data.value?.title || '')
  const html = computed(() => data.value?.html || '')

  return { title, html, pending }
}