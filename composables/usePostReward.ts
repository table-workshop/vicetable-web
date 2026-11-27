import type { StarAppSwitch } from '~/types/starpro'
import { calcAuthorReceive, tipFeeText } from '~/utils/formatApp'

/** 可打赏的固定档位（App `pages/forum/info.vue:1983-2042` 同款） */
export const REWARD_TIERS = [5, 10, 30, 50, 100, 200] as const

/**
 * 打赏。
 * 开关来自 `SProMultiApp/info`：`tippingEnabled → dsof`、`currencyName → assetsname`；
 * 费率来自 `task/tipConfig` 的 `tipPlatformRate`。
 */
export function usePostReward(opts: {
  id: number
  app: ComputedRef<StarAppSwitch | null>
  tipRate: ComputedRef<number>
  logged: ComputedRef<boolean>
  busy: Ref<boolean>
  note: Ref<string>
  refresh: () => Promise<unknown>
}) {
  const bff = useBff()
  const route = useRoute()
  const rewardOpen = ref(false)
  const rewardNum = ref(10)

  const tippingOn = computed(() => Number(opts.app.value?.tippingEnabled ?? 0) === 1)
  const currencyName = computed(() => opts.app.value?.currencyName || '金币')
  const authorReceive = computed(() => calcAuthorReceive(rewardNum.value, opts.tipRate.value))
  const rewardFee = computed(() => tipFeeText(opts.tipRate.value))

  async function sendReward() {
    if (!opts.logged.value) {
      await navigateTo('/login?from=' + encodeURIComponent(route.fullPath))
      return
    }
    if (opts.busy.value) return
    opts.busy.value = true
    opts.note.value = ''
    try {
      const res = await bff.post<{ code: number; msg?: string }>('/SProForum/postReward', {
        id: opts.id,
        num: rewardNum.value
      })
      if (res?.code === 1) {
        rewardOpen.value = false
        opts.note.value = `打赏了 ${rewardNum.value} ${currencyName.value}`
        await opts.refresh()
      } else {
        opts.note.value = res?.msg || '打赏没成功'
      }
    } finally {
      opts.busy.value = false
    }
  }

  return { rewardOpen, rewardNum, tippingOn, currencyName, authorReceive, rewardFee, sendReward }
}
