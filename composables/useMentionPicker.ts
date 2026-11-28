/**
 * @ 选人面板的数据层：最近聊天 + 昵称搜索 + 多选。
 * 对齐 App `components/mention-at-picker/mention-at-picker.vue`：
 * 打开先读 `myChat` 最近 30 条（排除自己），输入 320ms 防抖后走 `userList` 搜索，滚动/按钮翻页。
 */
import type { StarChat } from '~/types/starpro'
import { cacheMentionNames, userDisplayName, type MentionUser } from '~/utils/mention'

const PAGE_SIZE = 20
const RECENT_LIMIT = 30
const SEARCH_DEBOUNCE_MS = 320

interface UserRow {
  uid?: number
  name?: string
  screenName?: string
  avatar?: string
}

export function useMentionPicker() {
  const bff = useBff()
  const auth = useAuth()

  const recent = ref<MentionUser[]>([])
  const results = ref<MentionUser[]>([])
  const key = ref('')
  const loading = ref(false)
  const page = ref(1)
  const hasMore = ref(false)
  const selected = ref<MentionUser[]>([])

  const meUid = computed(() => Number(auth.user?.uid || 0))
  const searching = computed(() => Boolean(key.value.trim()))
  const rows = computed(() => (searching.value ? results.value : recent.value))
  const emptyText = computed(() => {
    if (loading.value) return searching.value ? '搜索中…' : '读取最近聊天…'
    return searching.value ? '未找到用户' : '暂无最近聊天，试试搜索用户'
  })

  /** 同一个人可能在不同接口里字段不同；这里只保留展示需要的三个字段 */
  function toUser(row: UserRow | null | undefined): MentionUser | null {
    const uid = Number(row?.uid || 0)
    if (!uid || uid === meUid.value) return null
    return { uid, name: userDisplayName(row) || `用户${uid}`, avatar: String(row?.avatar || '') }
  }

  async function loadRecent() {
    if (recent.value.length || loading.value) return
    loading.value = true
    try {
      const res = await bff.get<{ code?: number; data?: StarChat[] }>('/SProChat/myChat', {
        limit: RECENT_LIMIT,
        page: 1,
        order: 'lastTime'
      })
      if (!res || Number(res.code) !== 1) return
      const seen = new Set<number>()
      const out: MentionUser[] = []
      for (const chat of res.data || []) {
        // myChat 的 uid 是「我自己」，对端资料在 userJson
        const user = toUser(chat.userJson)
        if (!user || seen.has(user.uid)) continue
        seen.add(user.uid)
        out.push(user)
      }
      recent.value = out
    } finally {
      loading.value = false
    }
  }

  /** 连续敲键会并发回包：用代次只认最后一次，旧结果不许盖掉新结果 */
  let seq = 0
  let timer: ReturnType<typeof setTimeout> | null = null

  function cancelSearch() {
    if (timer) clearTimeout(timer)
    timer = null
  }

  async function search(nextPage: number) {
    const query = key.value.trim()
    if (!query) {
      results.value = []
      page.value = 1
      hasMore.value = false
      loading.value = false
      return
    }
    const mine = ++seq
    loading.value = true
    try {
      // App `searchUsersForMention` 走 GET，limit 20 / order created
      const res = await bff.get<{ code?: number; data?: UserRow[] }>('/SProUsers/userList', {
        searchParams: '',
        limit: PAGE_SIZE,
        page: nextPage,
        searchKey: query,
        order: 'created'
      })
      if (mine !== seq) return
      const list = (res && Array.isArray(res.data) ? res.data : [])
        .map(toUser)
        .filter((u): u is MentionUser => Boolean(u))
      if (nextPage === 1) {
        results.value = list
      } else {
        const seen = new Set(results.value.map((u) => u.uid))
        results.value = results.value.concat(list.filter((u) => !seen.has(u.uid)))
      }
      page.value = nextPage
      hasMore.value = list.length >= PAGE_SIZE
    } finally {
      if (mine === seq) loading.value = false
    }
  }

  function scheduleSearch() {
    cancelSearch()
    timer = setTimeout(() => {
      timer = null
      void search(1)
    }, SEARCH_DEBOUNCE_MS)
  }

  watch(key, (value) => {
    if (!value.trim()) {
      // 清空关键词立刻回到「最近聊天」，不等防抖
      seq++
      cancelSearch()
      results.value = []
      page.value = 1
      hasMore.value = false
      loading.value = false
      return
    }
    scheduleSearch()
  })

  function loadMore() {
    if (!searching.value || loading.value || !hasMore.value) return
    void search(page.value + 1)
  }

  function isOn(uid: number) {
    return selected.value.some((u) => u.uid === uid)
  }

  function toggle(user: MentionUser) {
    if (user.uid === meUid.value) return
    const at = selected.value.findIndex((u) => u.uid === user.uid)
    if (at >= 0) selected.value.splice(at, 1)
    else selected.value.push(user)
  }

  /** 确认时把昵称写进缓存：下次渲染 @[uid] 不用再问一次 userInfo */
  function take(): MentionUser[] {
    const users = [...selected.value]
    cacheMentionNames(users)
    return users
  }

  onBeforeUnmount(cancelSearch)

  return {
    recent,
    results,
    key,
    loading,
    searching,
    hasMore,
    selected,
    rows,
    emptyText,
    loadRecent,
    loadMore,
    isOn,
    toggle,
    take
  }
}