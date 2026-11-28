import type { StarChat } from '~/types/starpro'

/** 每个会话「读到哪一条」存在 localStorage（按账号分开），跨刷新保留；单位是秒，和接口的 lastTime 对齐 */
const READ_KEY = 'vt-msg-read'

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

  function stamp(chat: StarChat) {
    const id = String(chat.id || 0)
    const last = Number(chat.lastTime || 0)
    if (!id || !last) return
    readMap.value = { ...readMap.value, [id]: Math.max(last, Number(readMap.value[id] || 0)) }
  }

  /** 把一个会话记成「读到最后这一条」并落盘 */
  function stampChat(chat: StarChat) {
    stamp(chat)
    persistRead()
  }

  /** 全部标记已读：整批记账后只落盘一次 */
  function stampAllRead(chats: StarChat[]) {
    chats.forEach(stamp)
    persistRead()
  }

  /** 会话行上的未读：本地读过之后，只有更新的消息（lastTime 更大）才重新显示 */
  function rowUnread(chat: StarChat): number {
    const n = Number(chat.myUnRead || 0)
    if (n <= 0) return 0
    // 最后一条是我自己发的：这条会话不可能有对我的未读，服务端缓存里的 myUnRead 是旧的
    if (Number(chat.lastMsg?.uid || 0) === Number(auth.user?.uid || 0)) return 0
    const read = Number(readMap.value[String(chat.id || 0)] || 0)
    return Number(chat.lastTime || 0) > read ? n : 0
  }

  function clear() {
    readMap.value = {}
  }

  return { hydrateRead, stampChat, stampAllRead, rowUnread, clear }
}