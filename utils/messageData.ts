import type { StarChat, StarInboxItem, StarUnread } from '~/types/starpro'

/** 消息数据为空时的统一快照，避免各入口分别维护一份未读字段 */
export const EMPTY_UNREAD: Readonly<StarUnread> = {
  total: 0,
  chat: 0,
  comment: 0,
  fan: 0,
  finance: 0,
  system: 0,
  atMention: 0,
  taskClaimable: 0,
  forumModeratorTodo: 0
}

export function emptyUnread(): StarUnread {
  return { ...EMPTY_UNREAD }
}

/** 收件箱行只有 `isread === 0` 才计为未读 */
export function countUnreadInbox(rows?: StarInboxItem[]): number {
  return (rows ?? []).reduce((total, row) => total + (Number(row.isread) === 0 ? 1 : 0), 0)
}

/**
 * 正常私信行 `uid` 是对方，我的未读在 `otherUnRead`；只有自聊行才用 `myUnRead`。
 * 返回清掉自己这一侧未读的新对象，不修改服务端返回的原对象。
 */
export function clearOwnUnread(chat: StarChat, myUid: number): StarChat {
  const selfChat = Number(chat.uid) === Number(myUid)
  return selfChat ? { ...chat, myUnRead: 0 } : { ...chat, otherUnRead: 0 }
}

/**
 * 合并两份会话列表：同一会话只接受不早于当前快照的行，
 * 防止较慢的请求把刚同步到的最后一条消息覆盖回旧值。
 */
export function mergeChatSnapshots(current: StarChat[], incoming: StarChat[]): StarChat[] {
  const previous = new Map(current.map((row) => [Number(row.id), row]))
  return incoming.map((row) => {
    const old = previous.get(Number(row.id))
    if (!old) return row
    if (Number(row.lastTime || 0) < Number(old.lastTime || 0)) return old
    return { ...old, ...row }
  })
}
