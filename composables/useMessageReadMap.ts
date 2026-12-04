import type { StarChat } from '~/types/starpro'

type ReadCursor = Pick<StarChat, 'id' | 'lastTime'>

/** 每个会话「读到哪一条」存在 localStorage（按账号分开），跨刷新保留；单位是秒，和接口的 lastTime 对齐 */
const READ_KEY = 'vt-msg-read'

/**
 * 单行未读的纯计算，方便独立验证字段方向。
 *
 * `myChat` 的 `uid` 是对方、`toid` 是我；正常私信行「我的未读」在
 * `otherUnRead`，`myUnRead` 是对方那一侧的未读。App
 * `pages/tabPage/msg.vue:180-190` 也是按 `chat.uid === uid` 分流。
 * 之前只读 `myUnRead`，对方发来新消息时会拿到 0，整个面板就误判成已读完。
 */
export function chatUnreadFor(chat: StarChat, myUid: number, readAt = 0): number {
  const selfChat = Number(chat.uid || 0) === Number(myUid || 0)
  // 两个字段方向不同，缺字段时不能拿另一个方向兜底，否则会把对方的未读算到自己头上。
  const n = Number((selfChat ? chat.myUnRead : chat.otherUnRead) ?? 0)
  if (n <= 0) return 0
  return Number(chat.lastTime || 0) > Number(readAt || 0) ? n : 0
}

/**
 * 会话已读游标。只负责「读到哪一条」的记账与持久化，
 * 抽屉的取数、列表与开合状态在 `useMessages` 里，两边互不掺。
 */
export function useMessageReadMap() {
  const auth = useAuth()
  const readMap = useState<Record<string, number>>('msg-read-map', () => ({}))

  /**
   * 接口的会话列表有 2–3 小时缓存，`setRead` 不会失效它，光看 `myUnRead` 会一直显示未读，
   * 所以在本地按会话记一份「读到的时间点」，只有更新的消息（lastTime 更大）才重新亮。
   */
  function readKey() {
    return READ_KEY + (auth.user?.uid ? '-' + auth.user.uid : '')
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

  function stamp(chat: ReadCursor) {
    const id = String(chat.id || 0)
    const last = Number(chat.lastTime || 0)
    if (!id || !last) return
    readMap.value = { ...readMap.value, [id]: Math.max(last, Number(readMap.value[id] || 0)) }
  }

  /** 把一个会话记成「读到最后这一条」并落盘 */
  function stampChat(chat: ReadCursor) {
    stamp(chat)
    persistRead()
  }

  /** 全部标记已读：整批记账后只落盘一次 */
  function stampAllRead(chats: ReadCursor[]) {
    chats.forEach(stamp)
    persistRead()
  }

  /** 会话行上的未读：本地读过之后，只有更新的消息（lastTime 更大）才重新显示。 */
  function rowUnread(chat: StarChat): number {
    return chatUnreadFor(chat, Number(auth.user?.uid || 0), Number(readMap.value[String(chat.id || 0)] || 0))
  }

  function clear() {
    if (import.meta.client) {
      const key = readKey()
      localStorage.removeItem(key)
      // 登出时 auth.user 可能已经被清空，此时把该账号命名的游标一起清掉，
      // 避免下次同一账号登录时把旧游标恢复回来、把新未读吃掉。
      if (!auth.user?.uid) {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i)
          if (k === READ_KEY || k?.startsWith(READ_KEY + '-')) localStorage.removeItem(k)
        }
      }
    }
    readMap.value = {}
  }

  return { hydrateRead, stampChat, stampAllRead, rowUnread, clear }
}