/**
 * 「消息」抽屉的取数与动作，对齐 App `pages/tabPage/msg.vue`（826 行）。
 *
 * App 的这条 tab 由四块组成：
 *  1) 三个数字入口：新增关注（`unread.fan`）／互动消息（`unread.comment + atMention`）／资产消息（`unread.finance`）
 *  2) 系统消息：`SProUsers/inbox{type:'system',limit:1}` 取最后一条做预览，未读数 `unread.system`
 *  3) 群聊助手：`isshowgroup==1` 时出现（本站 =1）
 *  4) 会话列表：`SProChat/myChat{limit:30,page:1,order:'lastTime'}`，只回私聊，群聊不在里面
 *
 * 网页端把它做成右侧抽屉，取数逻辑不变；系统消息、群聊助手、互动/资产消息、新增关注都已接到真页面；「全部已读」是抽屉里的真实动作。
 */
import type { StarChat, StarInboxItem, StarUnread } from '~/types/starpro'
import type { GroupChat } from '~/composables/useGroupChats'
import { useMessageReadMap } from '~/composables/useMessageReadMap'
import { chatPreview, chatStamp } from '~/utils/chatMsg'

/** App 一次拿 30 条会话（`msg.vue` 里 `limit: 30`，为性能只显示最近 30 条） */
const CHAT_LIMIT = 30
/** 收件箱轮询每类取 50 条，足以覆盖日常未读；超过 50 的角标按 50 显示 */
const INBOX_LIMIT = 50
/** 全局消息轮询间隔；当前会话自己的 msgList 轮询仍是 3s */
const RT_POLL_MS = 15000

let rtTimer: ReturnType<typeof setInterval> | null = null
let rtListeners = false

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

function countUnread(rows: StarInboxItem[] | undefined): number {
  return (rows || []).reduce((n, row) => n + (Number(row.isread) === 0 ? 1 : 0), 0)
}

export function useMessages() {
  const auth = useAuth()
  const bff = useBff()
  /** 已读游标单独一份（`useMessageReadMap`），这里只管取数与抽屉状态 */
  const read = useMessageReadMap()

  /** 抽屉开合放在 useState，导航按钮与抽屉是两处 DOM，要共享同一份状态 */
  const open = useState<boolean>('msg-open', () => false)
  const loading = useState<boolean>('msg-loading', () => false)
  const marking = useState<boolean>('msg-marking', () => false)
  const loaded = useState<boolean>('msg-loaded', () => false)
  const note = useState<string>('msg-note', () => '')
  const unread = useState<StarUnread>('msg-unread', () => ({ ...EMPTY_UNREAD }))
  const chats = useState<StarChat[]>('msg-chats', () => [])
  const groups = useState<GroupChat[]>('msg-groups', () => [])
  const system = useState<StarInboxItem | null>('msg-system', () => null)
  const groupOn = useState<boolean>('msg-group', () => false)
  /** 全局轮询进行中：不要把新请求叠到旧请求上 */
  const syncing = useState<boolean>('msg-syncing', () => false)
  /** 面板里正在看哪个会话：null = 会话列表，非 null = 内嵌会话详情 */
  const active = useState<StarChat | null>('msg-active', () => null)
  /**
   * 取数代次：退出登录 / 换账号时 +1。
   * 上一账号在途的请求回来时代次已变，结果直接丢弃，不会把别人的未读写进当前账号。
   */
  const gen = useState<number>('msg-gen', () => 0)
  const appKey = String(useRuntimeConfig().public.multiAppKey)

  /** 互动消息 = 评论 + @ 提醒（App `interactionUnread`） */
  const interactionUnread = computed(() => Number(unread.value.comment || 0) + Number(unread.value.atMention || 0))

  /**
   * 导航上的未读数用 realtime 合成值：收件箱按行计数、私信按本地已读游标、群聊单列。
   * 不再只信 `unreadNum.total`——它会缓存旧快照，新消息不增加、已读也不消失。
   * 会话行已经先回来了、分类收件箱还在路上时，用行上的已读游标兜底，
   * 否则页头会短暂显示 0 而导航仍有角标。
   */
  const chatUnread = computed(() => chats.value.reduce((sum, chat) => sum + read.rowUnread(chat), 0))
  const badge = computed(() => (auth.logged ? Math.max(Number(unread.value.total || 0), chatUnread.value) : 0))
  const badgeText = computed(() => (badge.value > 99 ? '99+' : badge.value > 0 ? String(badge.value) : ''))
  const hasBadge = computed(() => badge.value > 0)
  const unreadTotal = computed(() => badge.value)

  /** 全部群聊的未读之和；群聊消息不包含在 myChat 的私信行里 */
  const groupUnread = computed(() => {
    if (!auth.logged || !groupOn.value) return 0
    return groups.value.reduce((sum, row) => {
      // 实测 allChat 回 myUnRead；老字段 unRead 只作兜底。
      // isNew 不是每版接口都有，缺失时不能当 0，否则群聊永远不显示未读。
      // `myUnRead` 已经是服务端给当前用户的权威值；不要再根据最后一条是不是自己发的去过滤，
      // 否则群里最后一条恰好是自己发的时，之前别人发的未读会被整组藏掉。
      const n = Number(row.myUnRead ?? row.unRead ?? 0)
      return n > 0 ? sum + n : sum
    }, 0)
  })

  const groupLatest = computed(() =>
    groups.value.slice().sort((a, b) => Number(b.lastTime || 0) - Number(a.lastTime || 0))[0] || null
  )

  const groupPreview = computed(() => {
    const last = groupLatest.value
    if (!last) return '所有群聊都收集在里面啦'
    return chatPreview(last, {
      group: true,
      myUid: Number(auth.user?.uid || 0),
      senderName: String(last.name || '群聊')
    })
  })

  const groupStamp = computed(() => (groupLatest.value?.lastTime ? chatStamp(groupLatest.value.lastTime) : ''))

  const systemPreview = computed(() => {
    const text = system.value?.text
    if (!text) return '暂无系统消息'
    return text.replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').trim()
  })

  const empty = computed(() => auth.logged && !loading.value && chats.value.length === 0)

  /** 三个数字入口，顺序与 App 一致 */
  const digest = computed(() => [
    { key: 'fan', icon: 'user', label: '新增关注', hint: '谁关注了你', count: Number(unread.value.fan || 0), to: '/me/fans' },
    { key: 'comment', icon: 'comment', label: '互动消息', hint: '评论和 @', count: interactionUnread.value, to: '/messages/inbox?type=interaction' },
    { key: 'finance', icon: 'wallet', label: '资产消息', hint: '打赏与收支', count: Number(unread.value.finance || 0), to: '/messages/inbox?type=finance' },
  ])

  async function load() {
    if (!auth.logged) {
      chats.value = []
      system.value = null
      unread.value = { ...EMPTY_UNREAD }
      loaded.value = true
      return
    }
    if (loading.value) return
    const mine = gen.value
    /** 时间戳同时挡掉浏览器缓存和上游按 URL 建的缓存；用户实测 myChat 会停在旧快照上 */
    const rt = Date.now()
    loading.value = true
    try {
      const [unreadRes, chatRes, groupRes, systemRes, appRes] = await Promise.all([
        bff.get<{ code: number; data?: StarUnread }>('/SProUsers/unreadNum', { _rt: rt, forceRefresh: 1 }),
        bff.get<{ code: number; data?: StarChat[] }>('/SProChat/myChat', { limit: CHAT_LIMIT, page: 1, order: 'lastTime', _rt: rt, forceRefresh: 1 }),
        bff.get<{ code: number; data?: GroupChat[] }>('/SProChat/allChat', { limit: CHAT_LIMIT, page: 1, order: 'lastTime', _rt: rt, forceRefresh: 1 }),
        bff.post<{ code: number; data?: StarInboxItem[] }>('/SProUsers/inbox', { type: 'system', limit: 1, page: 1, _rt: rt }),
        groupOn.value ? Promise.resolve(null) : bff.get<{ code: number; data?: { isshowgroup?: number } }>('/SProMultiApp/info', { key: appKey }),
      ])
      if (mine !== gen.value) return
      if (unreadRes?.code === 1 && unreadRes.data) unread.value = { ...EMPTY_UNREAD, ...unreadRes.data }
      if (chatRes?.code === 1 && Array.isArray(chatRes.data)) {
        chats.value = chatRes.data
        syncActive()
      }
      if (groupRes?.code === 1 && Array.isArray(groupRes.data)) groups.value = groupRes.data
      if (systemRes?.code === 1) system.value = (systemRes.data && systemRes.data[0]) || null
      if (appRes?.code === 1) groupOn.value = Number(appRes.data?.isshowgroup ?? 1) === 1
    } finally {
      if (mine === gen.value) {
        loaded.value = true
        loading.value = false
      }
    }
  }

  /**
   * 只清「我这一侧」的未读：正常私信行 `uid` 是对方，我的未读在 `otherUnRead`；
   * 只有自聊行 `uid` 才是我自己，此时才用 `myUnRead`。对方的未读只存在于
   * 服务端返回的 `myUnRead` 字段里，这里不碰它。
   */
  function clearMyUnread(c: StarChat): StarChat {
    const selfChat = Number(c.uid) === Number(auth.user?.uid || 0)
    return selfChat ? { ...c, myUnRead: 0 } : { ...c, otherUnRead: 0 }
  }

  async function markAllRead() {
    if (!auth.logged) {
      note.value = '请先登录'
      return
    }
    if (marking.value) return
    const mine = gen.value
    marking.value = true
    try {
      const res = await bff.get<{ code: number; msg?: string }>('/SProUsers/setRead')
      if (mine !== gen.value) return
      if (res?.code === 1) {
        // 先按会话记下「读到哪一条」，再去服务端对齐：即使 myChat 还是旧缓存，行上的角标也不会再冒出来
        read.stampAllRead(chats.value)
        chats.value = chats.value.map(clearMyUnread)
        syncActive()
        unread.value = { ...EMPTY_UNREAD }
        note.value = '都标记成已读了'
        // 不再回头 load：myChat / unreadNum 仍是 2–3 小时前的缓存，
        // 会把刚清掉的角标又贴回来；直接让实时同步从 inbox 行重新算一次。
        void syncLive()
        return
      }
      note.value = res?.msg || '没标记成功，待会儿再试'
    } finally {
      if (mine === gen.value) marking.value = false
    }
  }

  /** 进某个会话（专属页或面板里的内嵌）就算读过这一条，行上的角标随之消失 */
  function markChatRead(id: number, lastTime?: number) {
    if (!auth.logged) return
    const chat = chats.value.find((c) => Number(c.id) === Number(id))
    // 全屏会话可能早于消息抽屉的 chats 列表加载；此时也要按传入的消息时间记账，
    // 否则服务端 setRead 后旧 myChat 缓存仍会把未读顶回来。
    // 传入的是实际渲染到的最后一条；没有消息时间才退回会话行时间。
    const at = Number(lastTime || chat?.lastTime || 0)
    if (at > 0) read.stampChat({ id, lastTime: at })
    if (!chat) return
    chats.value = chats.value.map((c) => (
      Number(c.id) === Number(id)
        ? { ...clearMyUnread(c), lastTime: Math.max(Number(c.lastTime || 0), at) }
        : c
    ))
    syncActive()
  }

  /**
   * 会话被标记已读或列表刷新后，active 仍指向打开时那份旧对象。
   * 用同一 id 的新对象替换，避免面板头部/资料继续读旧 myUnRead、lastTime。
   */
  function syncActive() {
    const current = active.value
    if (!current) return
    const fresh = chats.value.find((c) => Number(c.id) === Number(current.id))
    if (fresh && fresh !== current) active.value = fresh
  }

  /**
   * 合并一份新的会话列表：同一条会话只有时间更新的才覆盖，
   * 防止慢请求把刚轮询到的最后一条消息又盖回旧快照。
   */
  function mergeChats(current: StarChat[], incoming: StarChat[]): StarChat[] {
    const old = new Map(current.map((row) => [Number(row.id), row]))
    return incoming.map((row) => {
      const prev = old.get(Number(row.id))
      if (!prev) return row
      if (Number(row.lastTime || 0) < Number(prev.lastTime || 0)) return prev
      return { ...prev, ...row }
    })
  }

  /**
   * 全局增量同步：消息面板即使关着也运行。
   *
   * 上游没有 WebSocket；`myChat` / `unreadNum` 又会缓存旧快照（见 `_analysis/API_ISSUES.md`）。
   * 因此这里做三件事：
   *  1) 所有请求带 `_rt`，绕过按 URL 建立的缓存；
   *  2) 五类收件箱直接从列表算未读，不再只信 `unreadNum`；
   *  3) 会话列表和群聊都重新取，并用本地已读游标过滤，避免已读后被旧缓存顶回来。
   */
  async function syncLive() {
    if (!import.meta.client || !auth.logged || syncing.value) return
    if (document.visibilityState === 'hidden' || navigator.onLine === false) return
    const mine = gen.value
    const rt = Date.now()
    syncing.value = true
    try {
      const [unreadRes, chatRes, groupRes, systemRes, fanRes, commentRes, postCommentRes, atRes, financeRes] = await Promise.all([
        bff.get<{ code: number; data?: StarUnread }>('/SProUsers/unreadNum', { _rt: rt, forceRefresh: 1 }),
        bff.get<{ code: number; data?: StarChat[] }>('/SProChat/myChat', { limit: CHAT_LIMIT, page: 1, order: 'lastTime', _rt: rt, forceRefresh: 1 }),
        groupOn.value
          ? bff.get<{ code: number; data?: GroupChat[] }>('/SProChat/allChat', { limit: CHAT_LIMIT, page: 1, order: 'lastTime', _rt: rt, forceRefresh: 1 })
          : Promise.resolve(null),
        bff.post<{ code: number; data?: StarInboxItem[] }>('/SProUsers/inbox', { type: 'system', limit: INBOX_LIMIT, page: 1, _rt: rt }),
        bff.post<{ code: number; data?: StarInboxItem[] }>('/SProUsers/inbox', { type: 'fan', limit: INBOX_LIMIT, page: 1, _rt: rt }),
        bff.post<{ code: number; data?: StarInboxItem[] }>('/SProUsers/inbox', { type: 'comment', limit: INBOX_LIMIT, page: 1, _rt: rt }),
        bff.post<{ code: number; data?: StarInboxItem[] }>('/SProUsers/inbox', { type: 'postComment', limit: INBOX_LIMIT, page: 1, _rt: rt }),
        bff.post<{ code: number; data?: StarInboxItem[] }>('/SProUsers/inbox', { type: 'at_mention', limit: INBOX_LIMIT, page: 1, _rt: rt }),
        bff.post<{ code: number; data?: StarInboxItem[] }>('/SProUsers/inbox', { type: 'finance', limit: INBOX_LIMIT, page: 1, _rt: rt }),
      ])
      if (mine !== gen.value) return
      let next: StarUnread = { ...unread.value }
      if (unreadRes?.code === 1 && unreadRes.data) next = { ...next, ...unreadRes.data }

      if (chatRes?.code === 1 && Array.isArray(chatRes.data)) {
        chats.value = mergeChats(chats.value, chatRes.data)
        syncActive()
      }
      if (groupRes?.code === 1 && Array.isArray(groupRes.data)) groups.value = groupRes.data

      if (systemRes?.code === 1) {
        const rows = Array.isArray(systemRes.data) ? systemRes.data : []
        system.value = rows[0] || null
        next.system = countUnread(rows)
      }
      if (fanRes?.code === 1) next.fan = countUnread(fanRes.data)
      // 互动消息在 App 里由 postComment / comment / at_mention 三路组成；
      // 只算 comment 会把「帖子评论」漏掉，角标就会少。
      if (commentRes?.code === 1 || postCommentRes?.code === 1) {
        next.comment = countUnread(commentRes?.data) + countUnread(postCommentRes?.data)
      }
      if (atRes?.code === 1) next.atMention = countUnread(atRes.data)
      if (financeRes?.code === 1) next.finance = countUnread(financeRes.data)

      // 私信未读按本地已读游标重算；服务端 myUnRead 仍用于行数据的原始值
      next.chat = chats.value.length
        ? chats.value.reduce((sum, chat) => sum + read.rowUnread(chat), 0)
        : Number(next.chat || 0)
      next.total =
        next.chat +
        next.system +
        next.fan +
        next.comment +
        next.atMention +
        next.finance +
        Number(groupUnread.value || 0)
      unread.value = next
    } finally {
      if (mine === gen.value) syncing.value = false
    }
  }

  /** 页面可见时立即同步；切回标签页 / 网络恢复也补一次，不能等 15s */
  function onVisibility() {
    if (document.visibilityState === 'visible') void syncLive()
  }

  function onWake() {
    void syncLive()
  }

  function startRealtime() {
    if (!import.meta.client || !auth.logged) return
    if (!rtListeners) {
      document.addEventListener('visibilitychange', onVisibility)
      window.addEventListener('focus', onWake)
      window.addEventListener('online', onWake)
      rtListeners = true
    }
    if (rtTimer) return
    void syncLive()
    rtTimer = setInterval(() => {
      if (document.visibilityState === 'visible') void syncLive()
    }, RT_POLL_MS)
  }

  function stopRealtime() {
    if (rtTimer) {
      clearInterval(rtTimer)
      rtTimer = null
    }
    if (!import.meta.client || !rtListeners) return
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('focus', onWake)
    window.removeEventListener('online', onWake)
    rtListeners = false
  }

  /** 在面板里打开某个会话（不跳页）；点「全屏」才进 /chat/{id} */
  function openChat(chat: StarChat) {
    active.value = chat
  }

  /**
   * 退出登录时清场：不留下上一个账号的会话、未读和打开着的聊天窗口。
   * 换号时传 `false`：新账号的已读游标还要用，不能顺手清掉。
   */
  function reset(clearRead = true) {
    gen.value += 1
    open.value = false
    loaded.value = false
    loading.value = false
    marking.value = false
    note.value = ''
    unread.value = { ...EMPTY_UNREAD }
    chats.value = []
    groups.value = []
    system.value = null
    groupOn.value = false
    syncing.value = false
    active.value = null
    if (clearRead) read.clear()
  }

  function back() {
    active.value = null
  }

  function close() {
    open.value = false
    // 关闭后再次打开应回到消息列表；否则上次 active 还在，
    // 新私信到达后一开抽屉就会挂载旧会话并自动标成已读。
    active.value = null
  }

  function toggle() {
    if (open.value) {
      close()
      return
    }
    open.value = true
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
    groups,
    system,
    groupOn,
    active,
    syncing,
    // 派生
    digest,
    badgeText,
    hasBadge,
    unreadTotal,
    groupUnread,
    groupPreview,
    groupStamp,
    systemPreview,
    empty,
    // 动作
    load,
    syncLive,
    startRealtime,
    stopRealtime,
    markAllRead,
    close,
    toggle,
    openChat,
    back,
    reset,
    rowUnread: read.rowUnread,
    markChatRead,
    hydrateRead: read.hydrateRead
  }
}
