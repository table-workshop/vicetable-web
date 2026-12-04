/**
 * 群聊列表，对齐 App `pages/inbox/group.vue`：
 * `SProChat/allChat{limit,page,order:'lastTime'}`，行里有 `id/name/avatar/lastMsg/unread`，
 * 点进去复用同一个会话页（`msgList`/`sendMsg` 只认 chatid，私聊与群聊同一条通道）。
 */
export interface GroupChat {
  id: number
  name?: string
  /** 1 = 群聊（头像走 `pic`），其余是私聊（头像走 `userJson.avatar`） */
  type?: number
  /** 群头像（App `inbox/group.vue` 用 `item.pic`） */
  pic?: string
  /** 私聊对方的资料（App 同一列表里 `type!=1` 的行用 `userJson.avatar`） */
  userJson?: { uid?: number; name?: string; avatar?: string } | null
  /** 未读数：网页端实测 `allChat` 回的是 `myUnRead`，部分 App 版本用 `unRead`，两者都收 */
  myUnRead?: number
  unRead?: number
  /** 部分接口会带；缺省时不要拿它当 0，否则真实未读会被吞掉 */
  isNew?: number
  lastTime?: number
  lastMsg?: { type?: number; uid?: number; name?: string; text?: string; previewText?: string; url?: string; duration?: number } | null
}

const GROUP_PAGE_SIZE = 30

export function useGroupChats() {
  const auth = useAuth()
  const bff = useBff()

  const list = usePagedList<GroupChat>({
    key: () => Number(auth.user?.uid || 0),
    enabled: () => Boolean(auth.logged),
    pageSize: GROUP_PAGE_SIZE,
    fetch: async (page) => {
      const res = await bff.get<{ code: number; msg?: string; data?: GroupChat[] }>('/SProChat/allChat', {
        limit: GROUP_PAGE_SIZE,
        page,
        order: 'lastTime'
      })
      if (res?.code !== 1) return { rows: [], msg: res?.msg || '群聊没取回来，待会儿再试' }
      return { rows: Array.isArray(res.data) ? res.data : [] }
    }
  })

  return { list }
}