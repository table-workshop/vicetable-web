/**
 * 消息抽屉的公共入口，对齐 App `pages/tabPage/msg.vue` 的消息域。
 *
 * 状态按职责分层：抽屉界面（useMessageDrawer）、取数与已读动作（useMessageFeed）、
 * 角标/摘要派生（useMessageView）、轮询生命周期（useMessageRealtime）。
 * 这里只负责组装它们，并保持原有调用方使用的统一接口。
 */
import { useMessageDrawer } from '~/composables/messages/useMessageDrawer'
import { useMessageFeed } from '~/composables/messages/useMessageFeed'
import { useMessageRealtime } from '~/composables/messages/useMessageRealtime'
import { useMessageView } from '~/composables/messages/useMessageView'

export function useMessages() {
  const drawer = useMessageDrawer()
  const feed = useMessageFeed(drawer.active)
  const view = useMessageView(feed)
  const realtime = useMessageRealtime(feed.syncLive)

  /** 退出登录清场：抽屉与整个消息域一起复位；换号时保留已读游标 */
  function reset(clearRead = true) {
    drawer.reset()
    feed.reset(clearRead)
  }

  return {
    // 抽屉界面
    open: drawer.open,
    active: drawer.active,
    openChat: drawer.openChat,
    back: drawer.back,
    close: drawer.close,
    toggle: drawer.toggle,
    // 服务端快照与请求状态
    loading: feed.loading,
    marking: feed.marking,
    loaded: feed.loaded,
    note: feed.note,
    unread: feed.unread,
    chats: feed.chats,
    groups: feed.groups,
    system: feed.system,
    groupOn: feed.groupOn,
    syncing: feed.syncing,
    // 派生视图
    digest: view.digest,
    badgeText: view.badgeText,
    hasBadge: view.hasBadge,
    unreadTotal: view.unreadTotal,
    groupUnread: view.groupUnread,
    groupPreview: view.groupPreview,
    groupStamp: view.groupStamp,
    systemPreview: view.systemPreview,
    empty: view.empty,
    // 取数、已读与生命周期
    load: feed.load,
    syncLive: feed.syncLive,
    startRealtime: realtime.startRealtime,
    stopRealtime: realtime.stopRealtime,
    markAllRead: feed.markAllRead,
    reset,
    rowUnread: feed.rowUnread,
    markChatRead: feed.markChatRead,
    hydrateRead: feed.hydrateRead
  }
}
