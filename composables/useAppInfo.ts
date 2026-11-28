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

  return { app, currencyName }
}