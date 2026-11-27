/** 收支明细：App `pages/user/assets.vue` 的 `pay/payLogList`（一次取全量）。 */

export interface PayLog {
  outTradeNo?: string
  subject?: string
  totalAmount?: string | number
  isAdd?: boolean | number
  status?: number | string
  created?: number
}

export function usePayLogs() {
  const auth = useAuth()
  const bff = useBff()

  const rows = ref<PayLog[]>([])
  const loading = ref(false)
  const loaded = ref(false)
  const note = ref('')

  async function load() {
    if (!auth.logged) return
    loading.value = true
    try {
      const res = await bff.get<{ code: number; msg?: string; data?: PayLog[] }>('/pay/payLogList', {})
      if (res?.code !== 1) {
        note.value = res?.msg || '明细没取回来，待会儿再试'
        return
      }
      note.value = ''
      // 接口不带正负标记：App 也是看金额字符串是否以 '-' 开头来区分收支
      rows.value = (Array.isArray(res.data) ? res.data : []).map((row) => {
        const raw = String(row.totalAmount ?? '')
        const negative = raw.startsWith('-')
        return { ...row, totalAmount: negative ? raw.slice(1) : raw, isAdd: !negative }
      })
    } finally {
      loading.value = false
      loaded.value = true
    }
  }

  return { rows, loading, loaded, note, load }
}