/**
 * 「消息」抽屉的取数与动作，对齐 App `pages/tabPage/msg.vue`（826 行）。
 *
 * App 的这条 tab 由四块组成：
 *  1) 三个数字入口：新增关注（`unread.fan`）／互动消息（`unread.comment + atMention`）／资产消息（`unread.finance`）
 *  2) 系统消息：`SProUsers/inbox{type:'system',limit:1}` 取最后一条做预览，未读数 `unread.system`
 *  3) 群聊助手：`isshowgroup==1` 时出现（本站 =1）
 *  4) 会话列表：`SProChat/myChat{limit:30,page:1,order:'lastTime'}`，只回私聊，群聊不在里面
 *
 * 网页端把它做成右侧抽屉，取数逻辑不变；三个数字入口与系统/群聊/会话点进去都是新页面，
 * 按「需要新增页面的暂时不做」统一标「待开放」，只有「全部已读」是能真干的动作。
 */
import type { StarChat, StarInboxItem, StarUnread } from '~/types/starpro'
import { shanghaiParts } from '~/utils/time'

/** App 一次拿 30 条会话（`msg.vue` 里 `limit: 30`，为性能只显示最近 30 条） */
const CHAT_LIMIT = 30

const EMPTY_UNREAD: StarUnread = {
  total: 0,
  chat: 0,
  comment: 0,
  fan: 0,
  finance: 0,
  system: 0,
  atMention: 0,
  taskClaimable: 0,
  forumModeratorTodo: 0,
}

/** 每个会话「读到哪一条」存在 localStorage（按账号分开），跨刷新保留；单位是秒，和接口的 lastTime 对齐 */
const READ_KEY = 'vt-msg-read'

/** 会话最后一条消息的预览文案（对齐 App 模板里的分支：0 文本 / 1 图 / 2 语音 / 4 系统 / 5 转账） */
export function chatPreview(chat: StarChat): string {
  const msg = chat.lastMsg
  if (!msg) return '暂无消息'
  if (msg.type === 1) return '[图片]'
  if (msg.type === 2) return '[语音]'
  if (msg.type === 5) return '[转账]'
  if (msg.type !== 0) return '[消息]'
  return (msg.text || '').replace(/<[^>]*>/g, '').trim() || '暂无消息'
}

/** 会话时间：今天给时分，其它给月日（App `chatFormatDate`） */
export function chatStamp(ts: number): string {
  if (!ts) return ''
  const time = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).format(new Date(ts * 1000))
  const { year, month, day } = shanghaiParts(ts)
  const today = shanghaiParts(new Date())
  if (year === today.year && month === today.month && day === today.day) return time
  return month + '-' + day
}

export function useMessages() {
  const auth = useAuth()
  const bff = useBff()

  /** 抽屉开合放在 useState，导航按钮与抽屉是两处 DOM，要共享同一份状态 */
  const open = useState<boolean>('msg-open', () => false)
  const loading = useState<boolean>('msg-loading', () => false)
  const marking = useState<boolean>('msg-marking', () => false)
  const loaded = useState<boolean>('msg-loaded', () => false)
  const note = useState<string>('msg-note', () => '')
  const unread = useState<StarUnread>('msg-unread', () => ({ ...EMPTY_UNREAD }))
  const chats = useState<StarChat[]>('msg-chats', () => [])
  const system = useState<StarInboxItem | null>('msg-system', () => null)
  const groupOn = useState<boolean>('msg-group', () => false)
  /** 面板里正在看哪个会话：null = 会话列表，非 null = 内嵌会话详情 */
  const active = useState<StarChat | null>('msg-active', () => null)
  /**
   * 每个会话读到哪一条：`{ [chatid]: lastTime }`。
   * 接口的会话列表有 2–3 小时缓存，`setRead` 不会失效它，光看 `myUnRead` 会一直显示未读，
   * 所以在本地按会话记一份「读到的时间点」，只有更新的消息（lastTime 更大）才重新亮。
   */
  const readMap = useState<Record<string, number>>('msg-read-map', () => ({}))

  /** 互动消息 = 评论 + @ 提醒（App `interactionUnread`） */
  const interactionUnread = computed(() => Number(unread.value.comment || 0) + Number(unread.value.atMention || 0))

  /**
   * 导航上的未读数只认 `unreadNum.total`（服务端按库算）。
   * 不要回落到会话的 `myUnRead` 求和：`myChat` 结果被服务端缓存 2–3 小时且 setRead 不会失效它，
   * 一旦回落，用户点了「全部已读」也会被旧缓存顶回来，永远消不掉。
   */
  const badge = computed(() => (auth.logged ? Number(unread.value.total || 0) : 0))
  const badgeText = computed(() => (badge.value > 99 ? '99+' : badge.value > 0 ? String(badge.value) : ''))
  const hasBadge = computed(() => badge.value > 0)

  const systemPreview = computed(() => {
    const text = system.value?.text
    if (!text) return '暂无系统消息'
    return text.replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').trim()
  })

  const empty = computed(() => auth.logged && !loading.value && chats.value.length === 0)

  /** 三个数字入口，顺序与 App 一致 */
  const digest = computed(() => [
    { key: 'fan', label: '新增关注', hint: '谁关注了你', count: Number(unread.value.fan || 0) },
    { key: 'comment', label: '互动消息', hint: '评论和 @', count: interactionUnread.value },
    { key: 'finance', label: '资产消息', hint: '打赏与收支', count: Number(unread.value.finance || 0) },
  ])

  async function load() {
    if (!auth.logged) {
      chats.value = []
      system.value = null
      unread.value = { ...EMPTY_UNREAD }
      loaded.value = true
      return
    }
    loading.value = true
    const [unreadRes, chatRes, systemRes, appRes] = await Promise.all([
      bff.get<{ code: number; data?: StarUnread }>('/SProUsers/unreadNum'),
      bff.get<{ code: number; data?: StarChat[] }>('/SProChat/myChat', { limit: CHAT_LIMIT, page: 1, order: 'lastTime' }),
      bff.post<{ code: number; data?: StarInboxItem[] }>('/SProUsers/inbox', { type: 'system', limit: 1, page: 1 }),
      groupOn.value ? Promise.resolve(null) : bff.get<{ code: number; data?: { isshowgroup?: number } }>('/SProMultiApp/info', { key: 'NrhhpE5P' }),
    ])
    if (unreadRes?.code === 1 && unreadRes.data) unread.value = { ...EMPTY_UNREAD, ...unreadRes.data }
    if (chatRes?.code === 1 && Array.isArray(chatRes.data)) chats.value = chatRes.data
    if (systemRes?.code === 1) system.value = (systemRes.data && systemRes.data[0]) || null
    if (appRes?.code === 1) groupOn.value = Number(appRes.data?.isshowgroup ?? 1) === 1
    loaded.value = true
    loading.value = false
  }

  async function markAllRead() {
    if (!auth.logged) {
      note.value = '请先登录'
      return
    }
    if (marking.value) return
    marking.value = true
    const res = await bff.get<{ code: number; msg?: string }>('/SProUsers/setRead')
    marking.value = false
    if (res?.code === 1) {
      // 先按会话记下「读到哪一条」，再去服务端对齐：即使 myChat 还是旧缓存，行上的角标也不会再冒出来
      stampAllRead()
      chats.value = chats.value.map((c) => ({ ...c, myUnRead: 0, otherUnRead: 0 }))
      unread.value = { ...EMPTY_UNREAD }
      note.value = '都标记成已读了'
      await load()
      return
    }
    note.value = res?.msg || '没标记成功，待会儿再试'
  }

  /** 会话行上的未读：本地读过之后，只有更新的消息（lastTime 更大）才重新显示 */
  function rowUnread(chat: StarChat): number {
    const n = Number(chat.myUnRead || 0)
    if (n <= 0) return 0
    const read = Number(readMap.value[String(chat.id || 0)] || 0)
    return Number(chat.lastTime || 0) > read ? n : 0
  }

  function readKey() {
    return READ_KEY + (auth.user?.uid ? '-' + auth.user.uid : '')
  }

  /** 把一个会话记成「读到最后这一条」 */
  function stampChat(chat: StarChat) {
    const id = String(chat.id || 0)
    const last = Number(chat.lastTime || 0)
    if (!id || !last) return
    readMap.value = { ...readMap.value, [id]: Math.max(last, Number(readMap.value[id] || 0)) }
  }

  function stampAllRead() {
    chats.value.forEach(stampChat)
    persistRead()
  }

  function persistRead() {
    if (import.meta.client) localStorage.setItem(readKey(), JSON.stringify(readMap.value))
  }

  /** 客户端从 localStorage 恢复读态（SSR 拿不到，服务端渲染时按「全未读」处理） */
  function hydrateRead() {
    if (!import.meta.client) return
    try {
      const raw = JSON.parse(localStorage.getItem(readKey()) || '{}') as Record<string, number>
      readMap.value = raw && typeof raw === 'object' ? raw : {}
    } catch {
      localStorage.removeItem(readKey())
      readMap.value = {}
    }
  }

  /** 进某个会话（专属页或面板里的内嵌）就算读过这一条，行上的角标随之消失 */
  function markChatRead(id: number) {
    const chat = chats.value.find((c) => Number(c.id) === Number(id))
    if (!chat) return
    stampChat(chat)
    persistRead()
    chats.value = chats.value.map((c) => (Number(c.id) === Number(id) ? { ...c, myUnRead: 0 } : c))
  }

  /** 在面板里打开某个会话（不跳页）；点「全屏」才进 /chat/{id} */
  function openChat(chat: StarChat) {
    active.value = chat
  }

  /** 从内嵌会话退回列表 */
  /** 退出登录时清场：不留下上一个账号的会话、未读和打开着的聊天窗口 */
  function reset() {
    open.value = false
    loaded.value = false
    note.value = ''
    unread.value = { ...EMPTY_UNREAD }
    chats.value = []
    system.value = null
    active.value = null
  }

  function back() {
    active.value = null
  }

  function close() {
    open.value = false
  }

  function toggle() {
    open.value = !open.value
  }

  /** 打开时每次重新拉一遍（App 切回这条 tab 也会重取） */
  async function show() {
    open.value = true
    note.value = ''
    await load()
  }

  return {
    // 状态
    open,
    loading,
    marking,
    loaded,
    note,
    unread,
    chats,
    system,
    groupOn,
    active,
    // 派生
    digest,
    interactionUnread,
    badge,
    badgeText,
    hasBadge,
    systemPreview,
    empty,
    // 动作
    load,
    markAllRead,
    close,
    toggle,
    show,
    openChat,
    back,
    reset,
    rowUnread,
    markChatRead,
    hydrateRead,
    // 工具
    chatPreview,
    chatStamp,
  }
}
