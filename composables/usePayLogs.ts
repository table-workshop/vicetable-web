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
      // App `assets.vue:234` 只处理字符串金额：'-' 开头记支出并去掉负号；
      // 非字符串原样保留接口给的 isAdd，网页端不额外推断。
      rows.value = (Array.isArray(res.data) ? res.data : []).map((row) => {
        if (typeof row.totalAmount !== 'string') return row
        const negative = row.totalAmount.startsWith('-')
        return {
          ...row,
          totalAmount: negative ? row.totalAmount.slice(1) : row.totalAmount,
          isAdd: !negative
        }
      })
    } finally {
      loading.value = false
      loaded.value = true
    }
  }

  return { rows, loading, loaded, note, load }
}