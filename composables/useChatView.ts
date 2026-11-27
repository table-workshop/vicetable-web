import type { StarChatMsg } from '~/types/starpro'
import { MSG_POLL_MS, dayKey } from '~/utils/chatMsg'

/** 一行要嘛是日期分隔，要嘛是一条消息；`showDay` 只在该天第一条上为真 */
export interface ChatRow {
  key: string
  day: string
  showDay: boolean
  msg: StarChatMsg
}

export interface ChatViewOptions {
  messages: Ref<StarChatMsg[]>
  hasMore: Ref<boolean>
  loadingOlder: Ref<boolean>
  /** 翻旧消息；传滚动容器以便锚住位置 */
  loadOlder: (el: HTMLElement | null) => Promise<unknown>
  /** 轮询用的取数（页面与面板的实现不同：页面要避开面板正在看的会话） */
  poll: () => void | Promise<unknown>
}

/**
 * 会话视图的共用行为：日期分隔、翻旧消息的滚动锚定、贴底才跟随新消息、轮询。
 * 专属页 `/chat/[id]` 与面板内嵌的 `MessageChat` 都用这一份，避免两处各写一套。
 */
export function useChatView(options: ChatViewOptions) {
  const { messages, hasMore, loadingOlder, loadOlder, poll } = options

  const listEl = ref<HTMLElement | null>(null)
  /** 是否贴在底部：只有贴底时来新消息才自动滚，翻旧消息时不许被拽回去 */
  const stick = ref(true)

  const rows = computed<ChatRow[]>(() => {
    const out: ChatRow[] = []
    let last = ''
    for (const [i, msg] of messages.value.entries()) {
      const day = dayKey(Number(msg.created || 0))
      const showDay = day !== last
      if (showDay) last = day
      out.push({ key: String(msg.id ?? msg.created + '-' + i), day, showDay, msg })
    }
    return out
  })

  const olderLabel = computed(() => (loadingOlder.value ? '正在翻' : '看更早的'))

  function toBottom(force = false) {
    if (force) stick.value = true
    void nextTick(() => {
      const el = listEl.value
      if (el) el.scrollTop = el.scrollHeight
    })
  }

  function onScroll() {
    const el = listEl.value
    if (!el) return
    stick.value = el.scrollHeight - el.scrollTop - el.clientHeight < 120
    if (el.scrollTop < 48 && hasMore.value && !loadingOlder.value) void loadOlder(el)
  }

  let timer: ReturnType<typeof setInterval> | null = null
  /** 上一次轮询没回来就不再发：3s 一跳遇上慢网会让同一份消息列表被写两次 */
  let polling = false

  function startPolling() {
    if (timer) return
    timer = setInterval(() => {
      if (document.visibilityState !== 'visible' || polling) return
      polling = true
      void Promise.resolve(poll()).finally(() => {
        polling = false
      })
    }, MSG_POLL_MS)
  }

  function stopPolling() {
    if (!timer) return
    clearInterval(timer)
    timer = null
    polling = false
  }

  /** 消息条数变了：贴底才跟过去 */
  watch(
    () => messages.value.length,
    () => {
      if (stick.value) toBottom()
    }
  )

  return { listEl, stick, rows, olderLabel, toBottom, onScroll, startPolling, stopPolling }
}

