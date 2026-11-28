/**
 * 收件箱取数与分页，对齐 App `pages/inbox/message.vue`：
 *  POST `/SProUsers/inbox` {type,limit:8,page}，page 从 1 递增、追加，按时间倒序。
 *
 * 三种入口共用一份逻辑：
 *  - `system`     系统通知（type=system）
 *  - `interaction` 互动消息：App 把 postComment / comment / at_mention 三路各取一页再合并排序
 *  - `finance`    资产消息（type=finance）
 */
import type { StarInboxItem } from '~/types/starpro'

type InboxKind = 'system' | 'interaction' | 'finance'

interface InboxPage {
  code: number
  msg?: string
  total?: number
  data?: StarInboxItem[]
}

const PAGE_SIZE = 8
const INTERACTION_TYPES = ['postComment', 'comment', 'at_mention'] as const
/**
 * 标记已读要发的 type，对齐 App `pages/inbox/message.vue:setRead`：
 * 后端拿 `comment` 一次清掉 postComment/comment/space 三个桶，@ 提醒单独清，
 * 所以互动消息只发两条；单类页面原样发。App 从不发 `postComment`。
 */
const READ_TYPES: Record<InboxKind, readonly string[]> = {
  system: ['system'],
  finance: ['finance'],
  interaction: ['comment', 'at_mention']
}

export function useInboxFeed(kind: InboxKind) {
  const bff = useBff()
  const auth = useAuth()
  const msg = useMessages()

  const prefix = `inbox-${kind}`
  const items = useState<StarInboxItem[]>(`${prefix}-items`, () => [])
  const page = useState<number>(`${prefix}-page`, () => 0)
  const loading = useState<boolean>(`${prefix}-loading`, () => false)
  const marking = useState<boolean>(`${prefix}-marking`, () => false)
  const loaded = useState<boolean>(`${prefix}-loaded`, () => false)
  const hasMore = useState<boolean>(`${prefix}-more`, () => false)
  const note = useState<string>(`${prefix}-note`, () => '')
  const readDone = useState<boolean>(`${prefix}-read`, () => false)

  const types = kind === 'interaction' ? INTERACTION_TYPES : ([kind] as const)

  function pull(type: string, nextPage: number) {
    return bff.post<InboxPage>('/SProUsers/inbox', { type, limit: PAGE_SIZE, page: nextPage })
  }

  /** 拉一页；replace = true 时从头替换（首次加载/重试） */
  async function fetchPage(nextPage: number, replace = false) {
    if (!auth.logged || loading.value) return
    loading.value = true
    note.value = ''
    try {
      const pages = await Promise.all(types.map((type) => pull(type, nextPage)))
      let rows: StarInboxItem[] = []
      let full = false
      let failure = ''
      for (const res of pages) {
        if (res?.code !== 1) {
          failure = failure || res?.msg || ''
          continue
        }
        const data = Array.isArray(res.data) ? res.data : []
        rows = rows.concat(data)
        if (data.length >= PAGE_SIZE) full = true
      }
      // 互动消息三路里有一路失败、又没拿到任何行时，不要把「空」当成「没有消息」
      if (!rows.length && failure) {
        note.value = failure
        return
      }
      const merged = replace ? rows : items.value.concat(rows)
      merged.sort((a, b) => Number(b.created || 0) - Number(a.created || 0))
      // 三路各翻一页时，中途来了新消息会让第 2 页与已有的第 1 页重叠：按 type+id 去重
      const seen = new Set<string>()
      items.value = merged.filter((item) => {
        const key = `${item.type}:${item.id}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      page.value = nextPage
      // App 从不读 total 决定分页：这一页满了就还有下一页
      hasMore.value = full
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  /** 首次进入：从第 1 页重新取 */
  async function load() {
    if (!auth.logged) {
      // 游客态把整组分页状态一起复位：只清 items 会留下上一个账号的
      // page/hasMore/readDone，登录后首屏直接显示错的「加载更多」。
      items.value = []
      page.value = 0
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

  /** 标记这一类为已读；silent = 进页面时的静默已读 */
  async function markRead(silent = false) {
    if (!auth.logged || marking.value) return false
    marking.value = true
    let ok = true
    let failure = ''
    try {
      for (const type of READ_TYPES[kind]) {
        const res = await bff.get<{ code: number; msg?: string }>('/SProUsers/setRead', { type })
        if (res?.code !== 1) {
          ok = false
          failure = failure || res?.msg || ''
        }
      }
    } finally {
      marking.value = false
    }
    if (ok) {
      items.value = items.value.map((item) => ({ ...item, isread: 1 }))
      readDone.value = true
      if (!silent) note.value = '这些消息都标记成已读了'
      // 抽屉如果已经取过数，同步刷新它的未读和预览；没取过就等打开时自然拉新
      if (msg.loaded.value) await msg.load()
      return true
    }
    if (!silent) note.value = failure || '没标记成功，待会儿再试'
    return false
  }

  return {
    items,
    page,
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