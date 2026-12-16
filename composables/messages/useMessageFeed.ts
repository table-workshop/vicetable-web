import type { Ref } from 'vue'
import type { StarChat, StarInboxItem, StarUnread } from '~/types/starpro'
import type { GroupChat } from '~/composables/useGroupChats'
import { useMessageReadMap } from '~/composables/useMessageReadMap'
import { clearOwnUnread, countUnreadInbox, emptyUnread, mergeChatSnapshots } from '~/utils/messageData'

/** App 一次拿 30 条会话（`msg.vue` 里 `limit: 30`） */
const CHAT_LIMIT = 30
/** 收件箱每类取 50 条，足以覆盖日常未读 */
const INBOX_LIMIT = 50

type UnreadResponse = { code: number; data?: StarUnread }
type ChatsResponse = { code: number; data?: StarChat[] }
type GroupsResponse = { code: number; data?: GroupChat[] }
type InboxResponse = { code: number; data?: StarInboxItem[] }
type ResultResponse = { code: number; msg?: string }
type AppInfoResponse = { code: number; data?: { isshowgroup?: number } }

/** 消息域的取数与写动作；抽屉开合、角标派生和轮询生命周期各自独立 */
export function useMessageFeed(active: Ref<StarChat | null>) {
  const auth = useAuth()
  const bff = useBff()
  const read = useMessageReadMap()
  const appKey = String(useRuntimeConfig().public.multiAppKey)

  const loading = useState<boolean>('msg-loading', () => false)
  const marking = useState<boolean>('msg-marking', () => false)
  const loaded = useState<boolean>('msg-loaded', () => false)
  const note = useState<string>('msg-note', () => '')
  const unread = useState<StarUnread>('msg-unread', () => emptyUnread())
  const chats = useState<StarChat[]>('msg-chats', () => [])
  const groups = useState<GroupChat[]>('msg-groups', () => [])
  const system = useState<StarInboxItem | null>('msg-system', () => null)
  const groupOn = useState<boolean>('msg-group', () => false)
  /** 全局轮询进行中：不要把新请求叠到旧请求上 */
  const syncing = useState<boolean>('msg-syncing', () => false)
  /**
   * 取数代次：退出登录 / 换账号时 +1。
   * 上一账号的在途请求回来时代次已变，不能把别人的未读写进当前账号。
   */
  const generation = useState<number>('msg-gen', () => 0)

  const myUid = () => Number(auth.user?.uid || 0)

  /** 行数据刷新或标已读后，把抽屉里打开的旧对象换成同一 id 的新快照 */
  function syncActive() {
    const current = active.value
    if (!current) return
    const fresh = chats.value.find((chat) => Number(chat.id) === Number(current.id))
    if (fresh && fresh !== current) active.value = fresh
  }

  async function load() {
    if (!auth.logged) {
      chats.value = []
      system.value = null
      unread.value = emptyUnread()
      loaded.value = true
      return
    }
    if (loading.value) return
    const requestGeneration = generation.value
    /** 时间戳同时挡掉浏览器缓存和上游按 URL 建的缓存 */
    const requestStamp = Date.now()
    const cacheBust = { _rt: requestStamp, forceRefresh: 1 }
    loading.value = true
    try {
      const [unreadRes, chatRes, groupRes, systemRes, appRes] = await Promise.all([
        bff.get<UnreadResponse>('/SProUsers/unreadNum', cacheBust),
        bff.get<ChatsResponse>('/SProChat/myChat', { limit: CHAT_LIMIT, page: 1, order: 'lastTime', ...cacheBust }),
        bff.get<GroupsResponse>('/SProChat/allChat', { limit: CHAT_LIMIT, page: 1, order: 'lastTime', ...cacheBust }),
        bff.post<InboxResponse>('/SProUsers/inbox', { type: 'system', limit: 1, page: 1, _rt: requestStamp }),
        groupOn.value ? Promise.resolve(null) : bff.get<AppInfoResponse>('/SProMultiApp/info', { key: appKey })
      ])
      if (requestGeneration !== generation.value) return
      if (unreadRes?.code === 1 && unreadRes.data) unread.value = { ...emptyUnread(), ...unreadRes.data }
      if (chatRes?.code === 1 && Array.isArray(chatRes.data)) {
        chats.value = chatRes.data
        syncActive()
      }
      if (groupRes?.code === 1 && Array.isArray(groupRes.data)) groups.value = groupRes.data
      if (systemRes?.code === 1) system.value = systemRes.data?.[0] ?? null
      if (appRes?.code === 1) groupOn.value = Number(appRes.data?.isshowgroup ?? 1) === 1
    } finally {
      if (requestGeneration === generation.value) {
        loaded.value = true
        loading.value = false
      }
    }
  }

  async function markAllRead() {
    if (!auth.logged) {
      note.value = '请先登录'
      return
    }
    if (marking.value) return
    const requestGeneration = generation.value
    marking.value = true
    try {
      const res = await bff.get<ResultResponse>('/SProUsers/setRead')
      if (requestGeneration !== generation.value) return
      if (res?.code === 1) {
        // 本地先记下读到哪里，再让实时同步从收件箱行重新计算；myChat 缓存仍是旧的，不能重载。
        read.stampAllRead(chats.value)
        chats.value = chats.value.map((chat) => clearOwnUnread(chat, myUid()))
        syncActive()
        unread.value = emptyUnread()
        note.value = '都标记成已读了'
        void syncLive()
        return
      }
      note.value = res?.msg || '没标记成功，待会儿再试'
    } finally {
      if (requestGeneration === generation.value) marking.value = false
    }
  }

  /** 进入某个会话就算读过：更新本地游标和行数据；全屏会话可能早于抽屉列表加载 */
  function markChatRead(id: number, lastTime?: number) {
    if (!auth.logged) return
    const chat = chats.value.find((row) => Number(row.id) === Number(id))
    const readAt = Number(lastTime || chat?.lastTime || 0)
    if (readAt > 0) read.stampChat({ id, lastTime: readAt })
    if (!chat) return
    chats.value = chats.value.map((row) =>
      Number(row.id) === Number(id)
        ? { ...clearOwnUnread(row, myUid()), lastTime: Math.max(Number(row.lastTime || 0), readAt) }
        : row
    )
    syncActive()
  }

  /** 全局增量同步：消息面板关着也运行；上游 myChat / unreadNum 会缓存旧快照，故带时间戳重新取数 */
  async function syncLive() {
    if (!import.meta.client || !auth.logged || syncing.value) return
    if (document.visibilityState === 'hidden' || navigator.onLine === false) return
    const requestGeneration = generation.value
    const requestStamp = Date.now()
    const fresh = { _rt: requestStamp, forceRefresh: 1 }
    const unreadRows = (type: string) =>
      bff.post<InboxResponse>('/SProUsers/inbox', { type, limit: INBOX_LIMIT, page: 1, _rt: requestStamp })
    syncing.value = true
    try {
      const [unreadRes, chatRes, groupRes, systemRes, fanRes, commentRes, postCommentRes, atRes, financeRes] =
        await Promise.all([
          bff.get<UnreadResponse>('/SProUsers/unreadNum', fresh),
          bff.get<ChatsResponse>('/SProChat/myChat', { limit: CHAT_LIMIT, page: 1, order: 'lastTime', ...fresh }),
          groupOn.value
            ? bff.get<GroupsResponse>('/SProChat/allChat', { limit: CHAT_LIMIT, page: 1, order: 'lastTime', ...fresh })
            : Promise.resolve(null),
          unreadRows('system'),
          unreadRows('fan'),
          unreadRows('comment'),
          unreadRows('postComment'),
          unreadRows('at_mention'),
          unreadRows('finance')
        ])
      if (requestGeneration !== generation.value) return
      let next: StarUnread = { ...unread.value }
      if (unreadRes?.code === 1 && unreadRes.data) next = { ...next, ...unreadRes.data }

      if (chatRes?.code === 1 && Array.isArray(chatRes.data)) {
        chats.value = mergeChatSnapshots(chats.value, chatRes.data)
        syncActive()
      }
      if (groupRes?.code === 1 && Array.isArray(groupRes.data)) groups.value = groupRes.data

      if (systemRes?.code === 1) {
        const rows = Array.isArray(systemRes.data) ? systemRes.data : []
        system.value = rows[0] ?? null
        next.system = countUnreadInbox(rows)
      }
      if (fanRes?.code === 1) next.fan = countUnreadInbox(fanRes.data)
      // App 的互动消息由 postComment / comment / at_mention 三路组成。
      if (commentRes?.code === 1 || postCommentRes?.code === 1) {
        next.comment = countUnreadInbox(commentRes?.data) + countUnreadInbox(postCommentRes?.data)
      }
      if (atRes?.code === 1) next.atMention = countUnreadInbox(atRes.data)
      if (financeRes?.code === 1) next.finance = countUnreadInbox(financeRes.data)

      // 私信未读按本地已读游标重算；群聊未读计入总数，由视图层的 groupUnread 提供。
      next.chat = chats.value.length
        ? chats.value.reduce((sum, chat) => sum + read.rowUnread(chat), 0)
        : Number(next.chat || 0)
      const groupTotal = auth.logged && groupOn.value
        ? groups.value.reduce((sum, row) => sum + Math.max(0, Number(row.myUnRead ?? 0)), 0)
        : 0
      next.total =
        next.chat + next.system + next.fan + next.comment + next.atMention + next.finance + groupTotal
      unread.value = next
    } finally {
      if (requestGeneration === generation.value) syncing.value = false
    }
  }

  /** 退出登录清场；换号传 clearRead=false，保留新账号要用的已读游标 */
  function reset(clearRead = true) {
    generation.value += 1
    loaded.value = false
    loading.value = false
    marking.value = false
    note.value = ''
    unread.value = emptyUnread()
    chats.value = []
    groups.value = []
    system.value = null
    groupOn.value = false
    syncing.value = false
    if (clearRead) read.clear()
  }

  return {
    loading,
    marking,
    loaded,
    note,
    unread,
    chats,
    groups,
    system,
    groupOn,
    syncing,
    load,
    syncLive,
    markAllRead,
    markChatRead,
    reset,
    rowUnread: read.rowUnread,
    hydrateRead: read.hydrateRead
  }
}

export type MessageFeed = ReturnType<typeof useMessageFeed>
