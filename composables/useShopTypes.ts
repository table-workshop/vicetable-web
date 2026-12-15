import type { StarShopCategory } from '~/types/starpro'

/**
 * 商品分类表（`SProShop/shopTypeList`）：`parent == 0` 是一级大类，其余按 `parent` 挂在大类下。
 *
 * 商城列表与发布页要同一份表，条数各自照 App：`pages/shop/shop.vue` 取 50，
 * `pages/edit/addshop.vue` 取 100（后者要保证发布时选得到的分类都在表里）。
 */
export function useShopTypes() {
  const bff = useBff()

  /**
   * 分类在 SSR 期间就会被商城列表 / 发布页 await 加载；放进 useState，
   * 服务端渲染出的分类才能随 Nuxt payload 一起交给客户端水合。
   * 否则客户端会以空分类重渲染，造成筛选栏和统计数字的水合不一致。
   */
  const all = useState<StarShopCategory[]>('shop-types:all', () => [])
  const note = useState<string>('shop-types:note', () => '')

  const parents = computed(() => all.value.filter((row) => Number(row.parent) === 0))

  /** 某个大类下的子类；没有子类时返回空数组（App 允许只选大类） */
  const childrenOf = (id: number) =>
    Number(id) > 0 ? all.value.filter((row) => Number(row.parent) === Number(id)) : []

  async function load(limit: number) {
    const res = await bff.get<{ code: number; msg?: string; data?: StarShopCategory[] }>(
      '/SProShop/shopTypeList',
      { limit, page: 1 }
    )
    if (res?.code !== 1) {
      note.value = res?.msg || '分类没取回来，待会儿再试'
      return
    }
    all.value = Array.isArray(res.data) ? res.data : []
    note.value = ''
  }

  return { all, parents, childrenOf, note, load }
}
