import type { StarAppSwitch } from '~/types/starpro'

/**
 * 站点级开关与文案（`SProMultiApp/info`）：currencyName、switchForum、switchShop、noticeContent 等。
 * 公开接口，未登录也要取；同一请求内 useAsyncData 的 key 会去重，不会重复打上游。
 */
export function useAppInfo() {
  const bff = useBff()
  const appKey = String(useRuntimeConfig().public.multiAppKey)

  const { data } = useAsyncData('app-info', async () => {
    const res = await bff.get<{ code: number; data?: StarAppSwitch }>('/SProMultiApp/info', { key: appKey })
    return res?.code === 1 ? res.data ?? null : null
  })

  const app = computed(() => data.value ?? null)
  const currencyName = computed(() => String(app.value?.currencyName || '').trim() || '金币')

  /** 对齐 App `utils/chatTransferSpark.js` pickFromSource：整数化并夹最小值，缺配置按 1～999999 */
  const transfer = computed(() => {
    const min = Math.max(1, toInt(app.value?.chatTransferMin, 1))
    const max = Math.max(min, toInt(app.value?.chatTransferMax, 999999))
    return { enabled: toInt(app.value?.chatTransferEnabled, 1) === 1, min, max }
  })

  return { app, currencyName, transfer }
}

/** `parseInt` 语义：拿不到数字就回退（后端这两个字段可能给字符串） */
function toInt(value: unknown, fallback: number): number {
  const n = Number.parseInt(String(value ?? ''), 10)
  return Number.isNaN(n) ? fallback : n
}