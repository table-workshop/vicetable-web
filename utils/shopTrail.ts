/**
 * 商品链路的面包屑：商品详情、确认订单、商品内容、发布/修改商品共用。
 *
 * `from` 只描述用户从哪一个列表进来：
 * - me-orders：我的 → 我的订单
 * - me-sellorders：我的 → 我的店铺 → 售出的订单
 * - me-shop：我的 → 我的店铺
 * - 其他：商城
 */
export interface ShopCrumb {
  label: string
  to?: string
}

export function shopSource(from: unknown): string {
  return typeof from === 'string' ? from : ''
}

export function shopTrail(from: unknown): ShopCrumb[] {
  const source = shopSource(from)
  if (source === 'me-orders') {
    return [
      { label: '首页', to: '/' },
      { label: '我的', to: '/me' },
      { label: '我的订单', to: '/me/orders' },
    ]
  }
  if (source === 'me-sellorders') {
    return [
      { label: '首页', to: '/' },
      { label: '我的', to: '/me' },
      { label: '我的店铺', to: '/me/shop' },
      { label: '售出的订单', to: '/me/sellorders' },
    ]
  }
  if (source === 'me-shop') {
    return [
      { label: '首页', to: '/' },
      { label: '我的', to: '/me' },
      { label: '我的店铺', to: '/me/shop' },
    ]
  }
  return [
    { label: '首页', to: '/' },
    { label: '商城', to: '/shop' },
  ]
}

/** 商品链路自己的 URL：把来源继续带下去，返回详情后不会丢父级。 */
export function shopPath(id: number, suffix = '', from: unknown = ''): string {
  const source = shopSource(from)
  return `/shop/${id}${suffix}${source ? `?from=${encodeURIComponent(source)}` : ''}`
}
