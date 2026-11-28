import type { StarPost, StarShopItem } from '~/types/starpro'
import { renderRich } from '~/utils/richText'

/** 只处理「付费查看正文」这一类商品（App `pages/forum/info.vue:223-258` + `2786-2886`） */
const SHOP_TYPE_READ = 4

/**
 * 付费阅读。
 * App 只做 `type === 4`；其它商品类型会跳商品详情页（网页端为 `/shop/{id}`），付费逻辑不在这里。
 *
 * 三个接口各司其职：
 *  - `SProShop/isBuyShop{sid}`   查是否买过
 *  - `SProShop/shopInfo{key}`    取已购内容
 *  - `SProShop/buyShop{sid,fid}` 购买（fid 是帖子 id）
 */
export function usePostShop(opts: {
  id: number
  post: ComputedRef<StarPost | null>
  shopList: ComputedRef<StarShopItem[]>
  logged: ComputedRef<boolean>
  feedback: ReturnType<typeof useFeedback>
  rich: {
    isComment: ComputedRef<boolean>
    isVip: ComputedRef<boolean>
    isAuthor: ComputedRef<boolean>
    purview: ComputedRef<number>
    names: ComputedRef<Record<string, string>>
  }
}) {
  const bff = useBff()
  const shopBought = ref(false)
  const shopValue = ref('')
  const shopIsMd = ref(0)
  /** 正文到底拉到没有：拉失败不能显示成「已购买但内容为空」 */
  const shopPulled = ref(false)
  const shopPulling = ref(false)

  const shop = computed<StarShopItem | null>(
    () => opts.shopList.value.find((s) => Number(s.type) === SHOP_TYPE_READ) ?? null
  )
  const shopVipOn = computed(() => Number(shop.value?.vipDiscount || 0) > 0)
  /** App 模板里是 `parseInt(item.price * item.vipDiscount)`，这里用 Math.floor 保持一致 */
  const shopVipPrice = computed(() =>
    Math.floor(Number(shop.value?.price || 0) * Number(shop.value?.vipDiscount || 0))
  )
  const shopHtml = computed(() =>
    renderRich(shopValue.value, {
      isComment: opts.rich.isComment.value,
      isVip: opts.rich.isVip.value,
      isAuthor: opts.rich.isAuthor.value,
      purview: opts.rich.purview.value,
      names: opts.rich.names.value,
      // App `pages/shop/shoptext.vue:23` 与 `pages/forum/info.vue:229`：shopIsMd==1 走 Markdown
      markdown: Number(shopIsMd.value) === 1
    })
  )

  async function pullValue() {
    const s = shop.value
    if (!s) return
    shopPulling.value = true
    try {
      // shopInfo 回的是摊平的商品实体，没有 code；没买过时只是少了 value 字段
      const res = await bff.get<{ id?: number; value?: string; isMd?: number }>('/SProShop/shopInfo', { key: s.id })
      if (!res) {
        shopValue.value = ''
        shopPulled.value = false
        opts.feedback.note.value = '付费内容没取到'
        return
      }
      shopIsMd.value = Number(res.isMd || 0)
      shopValue.value = String(res.value || '')
      shopPulled.value = true
    } finally {
      shopPulling.value = false
    }
  }

  async function checkBought() {
    const s = shop.value
    if (!s || !opts.logged.value) return
    const res = await bff.get<{ code: number }>('/SProShop/isBuyShop', { sid: s.id })
    if (res?.code === 1) {
      shopBought.value = true
      await pullValue()
    }
  }

  async function buy() {
    const s = shop.value
    if (!s) return
    if (!opts.logged.value) {
      await navigateTo('/login?from=' + encodeURIComponent('/post/' + opts.id))
      return
    }
    await opts.feedback.run(
      async () => {
        const res = await bff.get<{ code: number; msg?: string }>('/SProShop/buyShop', {
          sid: s.id,
          fid: opts.id
        })
        if (res?.code !== 1) {
          opts.feedback.note.value = res?.msg || '购买没成功'
          return
        }
        shopBought.value = true
        opts.feedback.note.value = res?.msg || '买好了，正文已解锁'
        await pullValue()
      },
      '确定购买此商品吗?'
    )
  }

  return {
    shop,
    shopBought,
    shopPulled,
    shopPulling,
    shopVipOn,
    shopVipPrice,
    shopHtml,
    checkBought,
    buy,
    pull: pullValue
  }
}
