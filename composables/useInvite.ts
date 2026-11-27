/** 我的邀请：`invite/myCode` + `invite/stats` + `invite/list`，字段照 App `pages/user/invite.vue`。 */

import type { StarUser } from '~/types/starpro'

interface InviteCodeData {
  code?: string
  enabled?: boolean | number
  filled?: boolean | number
  benefits?: unknown
}

interface InviteStats {
  inviteCount?: number
  count?: number
}

const INVITE_PAGE_SIZE = 20

export function useInvite() {
  const auth = useAuth()
  const bff = useBff()
  const feedback = useFeedback()

  const code = ref('')
  const enabled = ref(true)
  const loaded = ref(false)
  const count = ref(-1)
  const note = ref('')

  const list = usePagedList<StarUser>({
    key: () => Number(auth.user?.uid || 0),
    enabled: () => Boolean(auth.logged) && enabled.value,
    pageSize: INVITE_PAGE_SIZE,
    fetch: async (page) => {
      const res = await bff.get<{ code: number; msg?: string; data?: StarUser[] | { list?: StarUser[]; records?: StarUser[]; total?: number } }>(
        '/invite/list',
        { page, limit: INVITE_PAGE_SIZE }
      )
      if (res?.code !== 1) return { rows: [], msg: res?.msg || '邀请记录没取回来' }
      // 接口可能直接给数组，也可能给 {list|records,total}（App 两种都兼容）
      const data = res.data
      const rows = Array.isArray(data) ? data : data?.list || data?.records || []
      return { rows }
    }
  })

  async function load() {
    if (!auth.logged) return
    const [mine, stats] = await Promise.all([
      bff.get<{ code: number; msg?: string; data?: InviteCodeData }>('/invite/myCode', {}),
      bff.get<{ code: number; data?: InviteStats }>('/invite/stats', {})
    ])
    if (mine?.code !== 1) {
      note.value = mine?.msg || '邀请码没取回来'
      enabled.value = false
      loaded.value = true
      return
    }
    code.value = mine.data?.code || ''
    enabled.value = mine.data?.enabled !== false && mine.data?.enabled !== 0
    const total = stats?.data?.inviteCount ?? stats?.data?.count
    if (total != null) count.value = Number(total)
    loaded.value = true
    if (enabled.value) await list.reload()
  }

  async function copyCode() {
    if (!code.value) return
    await copyText(code.value)
    feedback.note.value = '邀请码已复制'
  }

  return { code, enabled, loaded, count, note: computed(() => note.value || feedback.note.value), list, load, copyCode }
}