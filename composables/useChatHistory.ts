import type { StarChatMsg } from '~/types/starpro'
import { chatMsgKey } from '~/utils/chatMsg'

/** 对齐 App `pages/chat/history.vue`：每页 10 条，满页才还有下一页 */
const PAGE_SIZE = 10

interface MsgPage {
  code?: number
  msg?: string
  data?: StarChatMsg[]
}

/**
 * 聊天记录：按关键字搜历史消息，一页 10 条往回翻。
 * 上游每页按时间正序回（旧→新），这里每页自身倒过来再追加，
 * 拼出来就是「全局新→旧」，翻页时不会在列表中段跳时间。
 */
export function useChatHistory(chatid: number) {
  const bff = useBff()

  const rows = ref<StarChatMsg[]>([])
  const loading = ref(false)
  const loaded = ref(false)
  const done = ref(false)
  const note = ref('')
  const keyword = ref('')

  let page = 0
  let seq = 0

  async function fetchPage(next: number): Promise<StarChatMsg[] | null> {
    const res = await bff.post<MsgPage>('/SProChat/msgList', {
      chatid,
      limit: PAGE_SIZE,
      page: next,
      searchKey: keyword.value.trim()
    })
    if (!res || Number(res.code) !== 1) {
      note.value = res?.msg || '聊天记录没取到，稍后再试'
      return null
    }
    return res.data || []
  }

  async function reload() {
    const mine = ++seq
    rows.value = []
    page = 0
    done.value = false
    loaded.value = false
    note.value = ''
    loading.value = true
    try {
      const list = await fetchPage(1)
      if (mine !== seq || !list) return
      const seen = new Set<string>()
      const first: StarChatMsg[] = []
      for (const msg of list.slice().reverse()) {
        const key = chatMsgKey(msg)
        if (seen.has(key)) continue
        seen.add(key)
        first.push(msg)
      }
      rows.value = first
      page = 1
      done.value = list.length < PAGE_SIZE
      loaded.value = true
    } finally {
      if (mine === seq) loading.value = false
    }
  }

  async function more() {
    if (loading.value || done.value || page === 0) return
    const mine = seq
    loading.value = true
    try {
      const list = await fetchPage(page + 1)
      if (mine !== seq || !list) return
      const seen = new Set(rows.value.map(chatMsgKey))
      const older: StarChatMsg[] = []
      for (const msg of list.slice().reverse()) {
        const key = chatMsgKey(msg)
        if (seen.has(key)) continue
        seen.add(key)
        older.push(msg)
      }
      rows.value = rows.value.concat(older)
      page += 1
      done.value = list.length < PAGE_SIZE
    } finally {
      if (mine === seq) loading.value = false
    }
  }

  /** 改关键字即重搜；清空回全部历史 */
  async function search(text: string) {
    keyword.value = text
    await reload()
  }

  return { rows, loading, loaded, done, note, keyword, reload, more, search }
}