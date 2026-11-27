/**
 * 系统通知列表的取数与分页，对齐 App `pages/inbox/message.vue`：
 *  POST `/SProUsers/inbox` {type:'system',limit:8,page}，page 从 1 递增、追加；
 *  进页面时 `setRead('system')` 清掉系统未读。
 */
import type { StarInboxItem } from '~/types/starpro'

const PAGE_SIZE = 8

export function useSystemInbox() {
  const bff = useBff()
  const auth = useAuth()
  const msg = useMessages()

  const items = useState<StarInboxItem[]>('sys-inbox-items', () => [])
  const page = useState<number>('sys-inbox-page', () => 0)
  const total = useState<number>('sys-inbox-total', () => 0)
  const loading = useState<boolean>('sys-inbox-loading', () => false)
  const marking = useState<boolean>('sys-inbox-marking', () => false)
  const loaded = useState<boolean>('sys-inbox-loaded', () => false)
  const hasMore = useState<boolean>('sys-inbox-more', () => false)
  const note = useState<string>('sys-inbox-note', () => '')
  const readDone = useState<boolean>('sys-inbox-read', () => false)

  /** 拉一页；replace = true 时从头替换（首次加载/重试） */
  async function fetchPage(nextPage: number, replace = false) {
    if (!auth.logged || loading.value) return
    loading.value = true
    note.value = ''
    const res = await bff.post<{ code: number; msg?: string; total?: number; data?: StarInboxItem[] }>(
      '/SProUsers/inbox',
      { type: 'system', limit: PAGE_SIZE, page: nextPage }
    )
    if (res?.code === 1) {
      const data = Array.isArray(res.data) ? res.data : []
      const merged = replace ? data : items.value.concat(data)
      items.value = merged
      page.value = nextPage
      total.value = Number(res.total || merged.length || 0)
      // App 从不读 total 决定分页：这一页满了就还有下一页，空页/不满页才是到底
      hasMore.value = data.length >= PAGE_SIZE
      loaded.value = true
    } else {
      note.value = res?.msg || '通知没取到，待会儿再试'
    }
    loading.value = false
  }

  /** 首次进入：从第 1 页重新取 */
  async function load() {
    if (!auth.logged) {
      // 游客态必须把整组分页状态一起复位：只清 items 会留下上一个账号的
      // page/total/hasMore/readDone，登录后首屏直接显示错的「共 N 条」。
      items.value = []
      page.value = 0
      total.value = 0
      hasMore.value = false
      loaded.value = true
      readDone.value = false
      return
    }
    readDone.value = false
    await fetchPage(1, true)
  }

  /** 点「加载更多」 */
  async function more() {
    if (!hasMore.value || loading.value) return
    await fetchPage(page.value + 1, false)
  }

  /** 把系统通知标记为已读；silent = 进页面时的静默已读 */
  async function markRead(silent = false) {
    if (!auth.logged || marking.value) return false
    marking.value = true
    const res = await bff.get<{ code: number; msg?: string }>('/SProUsers/setRead', { type: 'system' })
    marking.value = false
    if (res?.code === 1) {
      items.value = items.value.map((item) => ({ ...item, isread: 1 }))
      readDone.value = true
      if (!silent) note.value = '系统通知都标记成已读了'
      // 抽屉如果已经取过数，同步刷新它的未读和预览；没取过就等打开时自然拉新
      if (msg.loaded.value) await msg.load()
      return true
    }
    if (!silent) note.value = res?.msg || '没标记成功，待会儿再试'
    return false
  }

  return {
    items,
    page,
    total,
    loading,
    marking,
    loaded,
    hasMore,
    note,
    readDone,
    load,
    more,
    markRead
  }
}
