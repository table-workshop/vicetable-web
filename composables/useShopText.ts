/**
 * 购后内容（App `pages/shop/shoptext.vue`）：同一个 `SProShop/shopInfo{key:sid}`，
 * 买家身份下才回 `value`（卖家看到的是自己商品的 `text`）。这里只取内容，不重复展示商品信息。
 * 接口是摊平的商品实体（无 `code/data` 外壳），没买过时只是没有 `value` 字段。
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
    const res = await bff.get<ShopText>('/SProShop/shopInfo', { key: id })
    if (!res) throw createError({ statusCode: 502, statusMessage: '内容没取回来' })
    if (!res.id) return { title: '', html: '' }
    const html = res.value
      ? renderRich(res.value, {
          isComment: false,
          isVip: Number(auth.user?.isvip || 0) > 0,
          isAuthor: false,
          purview: 0,
          markdown: Number(res.isMd || 0) === 1
        })
      : ''
    return { title: res.title || '', html }
  }, { watch: [() => Number(auth.user?.uid || 0)] })

  if (error.value) throw createError({ statusCode: 502, statusMessage: '内容没取回来' })

  const title = computed(() => data.value?.title || '')
  const html = computed(() => data.value?.html || '')

  return { title, html, pending }
}