/**
 * 群聊列表，对齐 App `pages/inbox/group.vue`：
 * `SProChat/allChat{limit,page,order:'lastTime'}`，行里有 `id/name/avatar/lastMsg/unread`，
 * 点进去复用同一个会话页（`msgList`/`sendMsg` 只认 chatid，私聊与群聊同一条通道）。
 */
export interface GroupChat {
  id: number
  name?: string
  pic?: string
  avatar?: string
  myUnRead?: number
  unread?: number
  lastTime?: number
  lastMsg?: { type?: number; uid?: number; text?: string; previewText?: string; url?: string; duration?: number } | null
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
      const rows = (Array.isArray(res.data) ? res.data : []).map((row) => ({
        ...row,
        avatar: row.avatar || row.pic,
        unread: row.myUnRead ?? row.unread
      }))
      return { rows }
    }
  })

  return { list }
}