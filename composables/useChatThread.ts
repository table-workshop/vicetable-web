/**
 * 会话详情（私聊）取数与动作，对齐 App `pages/chat/chat.vue` 的语义（不搬手势/键盘逻辑）。
 *
 * 接口实测（见 SESSION_MEMO「会话详情」）：
 *  - `SProChat/msgList{chatid,limit,page,forceRefresh}`：page 1 = 最新一页，data 按 created 正序，末条最新；
 *    翻页把旧页拼到前面并按 id 去重。
 *  - `SProChat/sendMsg`：文本 `{chatid,msg,type:0}`、图片 `{chatid,url,type:1}`、语音 `{chatid,url,type:2,duration}`。
 *    服务端会校验语音格式，浏览器侧不自造（网页端语音发送标待开放）。
 *  - `SProChat/msgSetRead{chatid}` 回 `code:0` 但服务端确实标记已读（只报告不修）。
 */
import type { StarChatMsg, StarUser } from '~/types/starpro'

export const MSG_PAGE_SIZE = 20
export const MSG_MAX_LENGTH = 300
export const MSG_POLL_MS = 3000

interface MsgPage {
  code?: number
  msg?: string
  data?: StarChatMsg[]
  hasMore?: boolean
}

interface SendResult {
  code?: number
  msg?: string
  data?: { id?: number; created?: number; text?: string; url?: string; type?: number }
}

/** Asia/Shanghai 的日期键，用于判断「要不要插日期分隔」 */
export function dayKey(ts: number): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(ts * 1000))
}

/** 日期分隔行的文案：今天 / 昨天 / 同一年只给月日 */
export function dayLabel(day: string): string {
  const today = dayKey(Date.now() / 1000)
  if (day === today) return '今天'
  if (day === dayKey(Date.now() / 1000 - 86400)) return '昨天'
  const [y, m, d] = day.split('-')
  const thisYear = String(new Date().getFullYear())
  return y === thisYear ? `${Number(m)}月${Number(d)}日` : `${y}年${Number(m)}月${Number(d)}日`
}

/** 对齐 App `formatDate`：今天只给时间，昨天给「昨天」，一周内给周几，更早给日期 */
export function msgStamp(ts: number): string {
  if (!ts) return ''
  const now = Date.now()
  const key = dayKey(ts)
  const time = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(new Date(ts * 1000))
  if (key === dayKey(now / 1000)) return time
  if (key === dayKey(now / 1000 - 86400)) return `昨天 ${time}`
  if (now / 1000 - ts < 6 * 86400) {
    const week = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', weekday: 'short' }).format(
      new Date(ts * 1000)
    )
    return `${week} ${time}`
  }
  const year = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric' }).format(
    new Date(ts * 1000)
  )
  const md = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(ts * 1000))
  return year === String(new Date().getFullYear()) ? `${md} ${time}` : `${year}年${md} ${time}`
}

/** 语音消息只渲染不录制：能播的只认这几种后缀，其余按「暂不支持」展示 */
export function isPlayableAudio(url?: string): boolean {
  const clean = String(url || '').split('?')[0].toLowerCase()
  return /\.(mp3|m4a|aac|wav|amr|ogg|webm)$/.test(clean)
}

/**
 * 同步版：不 await `useAsyncData`，供消息面板里的内嵌会话用（异步 setup 会要求 Suspense）。
 * 页面用下面的 `useChatThread`（await 完再拿派生值）。
 */
export function useChatThreadCore(chatid: number, peerUid: number) {
  const bff = useBff()
  const auth = useAuth()
  const feedback = useFeedback()

  // key 只带 chatid：带上 uid 会因为在服务端/客户端解析登录态的时刻不同而算出不同 key，
  // 首屏 hydration 拿不到同一份数据 → Vue 报 mismatch 并整棵重渲染。
  const pending = useAsyncData(
    'chat-' + chatid,
    async () => {
      const [list, follow, info] = await Promise.all([
        bff.get<MsgPage>('/SProChat/msgList', { chatid, limit: MSG_PAGE_SIZE, page: 1, forceRefresh: 1 }),
        peerUid ? bff.get<{ code?: number }>('/SProUsers/isFollow', { touid: peerUid }) : Promise.resolve(null),
        peerUid ? bff.get<StarUser>('/SProUsers/userInfo', { key: peerUid }) : Promise.resolve(null)
      ])
      return {
        page: Array.isArray(list?.data) ? list.data : [],
        hasMore: Boolean(list?.hasMore),
        followed: follow ? Number(follow.code) === 1 : null,
        peer: info && info.uid ? info : null,
        ok: Number(list?.code) === 1
      }
    }
  )
  const { data, error, refresh } = pending

  const messages = ref<StarChatMsg[]>([])
  const hasMore = ref(false)
  const loadingOlder = ref(false)
  const sending = ref(false)
  const uploading = ref(false)
  const followed = ref<boolean | null>(null)
  const page = ref(1)

  function sortMessages() {
    messages.value.sort((a, b) => {
      const d = Number(a.created || 0) - Number(b.created || 0)
      return d !== 0 ? d : Number(a.id || 0) - Number(b.id || 0)
    })
  }

  /** 合并一页：按 id 去重（乐观消息还没有 id，靠 created+text 兜住重复） */
  function merge(incoming: StarChatMsg[], prepend: boolean) {
    const seen = new Set(messages.value.map((m) => String(m.id ?? 'c' + m.created)))
    const fresh = incoming.filter((m) => {
      const key = String(m.id ?? 'c' + m.created)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    messages.value = prepend ? fresh.concat(messages.value) : messages.value.concat(fresh)
    sortMessages()
  }

  function apply() {
    messages.value = [...(data.value?.page ?? [])]
    hasMore.value = Boolean(data.value?.hasMore)
    followed.value = data.value?.followed ?? null
    sortMessages()
  }

  watch(data, apply, { immediate: true })

  const peer = computed<StarUser | null>(() => data.value?.peer ?? null)
  const online = computed(() => Number(peer.value?.isOnline || 0) === 1)
  const notFollowed = computed(() => followed.value === false)
  const empty = computed(() => !messages.value.length)
  const canSend = computed(() => auth.logged && !sending.value && !uploading.value)

  async function load(reset = true) {
    const res = await bff.get<MsgPage>('/SProChat/msgList', {
      chatid,
      limit: MSG_PAGE_SIZE,
      page: 1,
      forceRefresh: 1
    })
    if (Number(res?.code) !== 1) return
    if (reset) {
      messages.value = Array.isArray(res.data) ? res.data : []
      hasMore.value = Boolean(res.hasMore)
      sortMessages()
    } else {
      // 轮询拿的是第 1 页：它的 hasMore 只说明「还有更早的」，不能用来覆盖翻页进度，
      // 否则翻到底之后轮询一次又把「看更早的」按钮翻出来。
      merge(Array.isArray(res.data) ? res.data : [], false)
    }
  }

  /**
   * 往前翻一页旧消息。传了滚动容器就把位置锚住——
   * 旧消息是插在列表顶部的，不补偏移的话画面会往下跳一屏。
   */
  async function loadOlder(scroller?: HTMLElement | null) {
    if (loadingOlder.value || !hasMore.value) return
    loadingOlder.value = true
    const prevHeight = scroller?.scrollHeight || 0
    const prevTop = scroller?.scrollTop || 0
    try {
      const next = page.value + 1
      const res = await bff.get<MsgPage>('/SProChat/msgList', { chatid, limit: MSG_PAGE_SIZE, page: next })
      if (Number(res?.code) !== 1) return
      page.value = next
      merge(Array.isArray(res.data) ? res.data : [], true)
      hasMore.value = Boolean(res.hasMore)
    } finally {
      loadingOlder.value = false
      if (scroller) {
        await nextTick()
        scroller.scrollTop = scroller.scrollHeight - prevHeight + prevTop
      }
    }
  }

  async function setRead() {
    if (!auth.logged) return
    await bff.get('/SProChat/msgSetRead', { chatid })
  }

  function optimistic(msg: Partial<StarChatMsg>) {
    const local: StarChatMsg = {
      uid: Number(auth.user?.uid || 0),
      type: 0,
      created: Math.floor(Date.now() / 1000),
      userJson: (auth.user as unknown as StarUser) || undefined,
      ...msg
    }
    messages.value.push(local)
    sortMessages()
    return local
  }

  function drop(local: StarChatMsg) {
    const i = messages.value.indexOf(local)
    if (i >= 0) messages.value.splice(i, 1)
  }

  async function sendText(raw: string) {
    if (!auth.logged) {
      await navigateTo('/login?from=' + encodeURIComponent('/chat/' + chatid))
      return false
    }
    const text = String(raw || '').slice(0, MSG_MAX_LENGTH)
    if (!text.trim() || sending.value) return false
    sending.value = true
    feedback.note.value = ''
    const local = optimistic({ type: 0, text })
    try {
      const res = await bff.post<SendResult>('/SProChat/sendMsg', { chatid, msg: text, type: 0 })
      if (Number(res?.code) !== 1) {
        drop(local)
        feedback.note.value = res?.msg || '没发出去'
        return false
      }
      if (res?.data?.id) local.id = res.data.id
      if (res?.data?.created) local.created = res.data.created
      sortMessages()
      await load(false)
      return true
    } finally {
      sending.value = false
    }
  }

  async function sendImage(file: File) {
    if (!auth.logged) {
      await navigateTo('/login?from=' + encodeURIComponent('/chat/' + chatid))
      return false
    }
    if (uploading.value) return false
    uploading.value = true
    feedback.note.value = ''
    try {
      const form = new FormData()
      form.append('file', file)
      const res = (await $fetch('/api/upload', { method: 'POST', body: form })) as
        | { code?: number; msg?: string; data?: { url?: string } | string }
        | null
      const rawUrl = res?.data
      const url = typeof rawUrl === 'string' ? rawUrl : String(rawUrl?.url || '')
      if (!url) {
        feedback.note.value = res?.msg || '图片没传上去'
        return false
      }
      const sent = await bff.post<SendResult>('/SProChat/sendMsg', { chatid, url, type: 1 })
      if (Number(sent?.code) !== 1) {
        feedback.note.value = sent?.msg || '图片没发出去'
        return false
      }
      await load(false)
      return true
    } finally {
      uploading.value = false
    }
  }

  async function toggleFollow() {
    if (!auth.logged) {
      await navigateTo('/login?from=' + encodeURIComponent('/chat/' + chatid))
      return
    }
    const type = followed.value ? 0 : 1
    const res = await bff.get<{ code?: number; msg?: string }>('/SProUsers/follow', { touid: peerUid, type })
    if (Number(res?.code) === 1) {
      followed.value = type === 1
      feedback.note.value = type === 1 ? '关注上了' : '取消关注了'
    } else {
      feedback.note.value = res?.msg || '操作没成功'
    }
  }

  return {
    peer,
    online,
    messages,
    hasMore,
    loadingOlder,
    sending,
    uploading,
    followed,
    notFollowed,
    empty,
    canSend,
    error,
    refresh,
    load,
    loadOlder,
    setRead,
    sendText,
    sendImage,
    toggleFollow,
    /** 数据落地后手动同步一次：SSR 里 watch 不会在 render 前 flush，不调用会渲染成空会话 */
    sync: apply,
    ready: (async () => {
      await pending
    })(),
    note: feedback.note,
    busy: feedback.busy
  }
}

/** 页面版：等首屏数据落地再返回（`<script setup>` 同步读 default 会拿到 null） */
export async function useChatThread(chatid: number, peerUid: number) {
  const core = useChatThreadCore(chatid, peerUid)
  await core.ready
  core.sync()
  return core
}
