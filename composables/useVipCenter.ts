import type { StarVipInfo, StarVipPlan } from '~/types/starpro'

/**
 * VIP 中心（`pages/me/buyvip.vue`）的两份站点数据：
 *  - 套餐列表：`systemStarPro/vipTypeList` → `data.vip`（App getVipTypeList）
 *  - 站点折扣：`SProShop/vipInfo` → `data`（App getVipInfo）
 *
 * 用户自己的会员状态不在这里取：登录态里的 `auth.user` 已经由 userStatus 映射过
 * （isvip / vip 到期秒数 / assets），再打一次 userStatus 只会多一个 RTT。
 */
export async function useVipCenter() {
  const bff = useBff()

  const { data } = await useAsyncData('vip-center', async () => {
    const [plans, info] = await Promise.all([
      bff.get<{ code: number; vip?: StarVipPlan[] }>('/systemStarPro/vipTypeList'),
      bff.get<{ code: number; data?: StarVipInfo }>('/SProShop/vipInfo')
    ])
    return {
      plans: plans?.code === 1 ? plans.vip ?? [] : [],
      info: info?.code === 1 ? info.data ?? null : null
    }
  })

  const plans = computed<StarVipPlan[]>(() => data.value?.plans ?? [])
  const info = computed<StarVipInfo | null>(() => data.value?.info ?? null)

  /**
   * 对齐 App `pages/user/buyvip.vue` getVipInfo 的 zktext：
   * '1.0' → 无折扣、'0.0' → 免费、其余 → `discount * 10` 折。
   * App 写的是 `==`，数字 1/0 也会命中前两支；这里用 Number() 得到同一结果。
   */
  const discountText = computed(() => {
    const raw = info.value?.vipDiscount
    if (raw === undefined || raw === null || raw === '') return ''
    const rate = Number(raw)
    if (!Number.isFinite(rate)) return ''
    if (rate === 1) return '无折扣'
    if (rate === 0) return '免费'
    return Number((rate * 10).toFixed(2)) + '折'
  })

  return { plans, discountText }
}