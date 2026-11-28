/**
 * 实名 / 蓝V 认证，对齐 App：
 *  - `pages/user/identify.vue`  读 `identify/identifyStatus{uid}` → `{identifyConsumer, identifyCompany}`
 *    1 已认证 / -1 审核中 / 0 未认证
 *  - `pages/identify/consumer.vue` 个人认证提交 `identify/addConsumer{params:JSON{name,idCard}}`
 *  - `pages/identify/company.vue` 蓝V提交 `identify/addCompany{params:JSON{name,idcard:'1',regno:'1',entname}}`
 *    （App 表单里只有「认证称号」与「申请理由」，idcard/regno 是写死的占位）
 */
interface IdentifyStatus {
  identifyConsumer: number
  identifyCompany: number
}

/** 1 已认证 / -1 审核中 / 0 未认证（App `getSmVerifyText`、`getLvVerifyText` 同口径） */
export function identifyLabel(code: number, done: string): string {
  if (code === 1) return done
  if (code === -1) return '审核中'
  return '未认证'
}

export function identifyTagClass(code: number): 'is-ok' | 'is-wait' | 'is-none' {
  if (code === 1) return 'is-ok'
  return code === -1 ? 'is-wait' : 'is-none'
}

export function useIdentify() {
  const bff = useBff()
  const auth = useAuth()

  const consumer = ref(0)
  const company = ref(0)
  const loading = ref(false)
  const loaded = ref(false)
  const note = ref('')
  const busy = ref(false)

  async function load() {
    if (!auth.logged) {
      consumer.value = 0
      company.value = 0
      loaded.value = false
      return
    }
    loading.value = true
    note.value = ''
    try {
      // App `identify.vue:139` 带 uid，不带会取到「当前会话」之外的默认值
      const res = await bff.get<{ code: number; msg?: string; data?: IdentifyStatus }>(
        '/identify/identifyStatus',
        { uid: auth.user?.uid || 0 }
      )
      if (res?.code !== 1) {
        note.value = res?.msg || '认证状态没取回来，稍后再试'
        return
      }
      consumer.value = Number(res.data?.identifyConsumer ?? 0)
      company.value = Number(res.data?.identifyCompany ?? 0)
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  async function submitConsumer(name: string, idCard: string) {
    if (!name.trim() || !idCard.trim()) {
      note.value = '请把姓名和身份证号填完'
      return false
    }
    busy.value = true
    note.value = ''
    try {
      const res = await bff.get<{ code: number; msg?: string }>('/identify/addConsumer', {
        params: JSON.stringify({ name: name.trim(), idCard: idCard.trim() })
      })
      if (res?.code !== 1) {
        note.value = res?.msg || '提交没成功，稍后再试'
        return false
      }
      note.value = res.msg || '已提交，等审核'
      await load()
      return true
    } finally {
      busy.value = false
    }
  }

  async function submitCompany(name: string, entname: string) {
    if (!name.trim() || !entname.trim()) {
      note.value = '请把认证称号和申请理由填完'
      return false
    }
    busy.value = true
    note.value = ''
    try {
      const res = await bff.get<{ code: number; msg?: string }>('/identify/addCompany', {
        params: JSON.stringify({ name: name.trim(), idcard: '1', regno: '1', entname: entname.trim() })
      })
      if (res?.code !== 1) {
        note.value = res?.msg || '提交没成功，稍后再试'
        return false
      }
      note.value = res.msg || '已提交，等审核'
      await load()
      return true
    } finally {
      busy.value = false
    }
  }

  return { consumer, company, loading, loaded, note, busy, load, submitConsumer, submitCompany }
}