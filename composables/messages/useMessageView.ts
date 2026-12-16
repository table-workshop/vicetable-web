import type { MessageFeed } from '~/composables/messages/useMessageFeed'
import { chatPreview, chatStamp } from '~/utils/chatMsg'

/** 消息导航角标、入口摘要与空态的派生视图；不取数也不改数据 */
export function useMessageView(feed: MessageFeed) {
  const auth = useAuth()
  const { unread, chats, groups, system, groupOn, loading } = feed

  /** 互动消息 = 评论 + @ 提醒（App `interactionUnread`） */
  const interactionUnread = computed(() => Number(unread.value.comment || 0) + Number(unread.value.atMention || 0))

  /**
   * 导航角标以收件箱实时计数和本地已读游标为准；未读总数接口可能仍缓存旧快照。
   * 评论等入口和群聊单列在 digest / groupUnread 中，私信未读由本地游标计算。
   */
  const chatUnread = computed(() => chats.value.reduce((sum, chat) => sum + feed.rowUnread(chat), 0))
  const badge = computed(() => (auth.logged ? Math.max(Number(unread.value.total || 0), chatUnread.value) : 0))
  const badgeText = computed(() => (badge.value > 99 ? '99+' : badge.value > 0 ? String(badge.value) : ''))
  const hasBadge = computed(() => badge.value > 0)
  const unreadTotal = computed(() => badge.value)

  /** 全部群聊的未读之和；myUnRead 是服务端给当前用户的值，与最后一条消息的发送者无关 */
  const groupUnread = computed(() => {
    if (!auth.logged || !groupOn.value) return 0
    return groups.value.reduce((sum, row) => {
      const count = Number(row.myUnRead ?? 0)
      return count > 0 ? sum + count : sum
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
    { key: 'finance', icon: 'wallet', label: '资产消息', hint: '打赏与收支', count: Number(unread.value.finance || 0), to: '/messages/inbox?type=finance' }
  ])

  return {
    interactionUnread,
    badge,
    badgeText,
    hasBadge,
    unreadTotal,
    groupUnread,
    groupLatest,
    groupPreview,
    groupStamp,
    systemPreview,
    empty,
    digest
  }
}
