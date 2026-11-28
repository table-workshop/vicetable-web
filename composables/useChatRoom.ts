import type { StarChatGroup } from '~/types/starpro'

/**
 * 取单个会话的详情行。
 * 群聊走 `SProChat/groupInfo{id}`（`uid`=群主）；私聊这条接口会回「群聊不存在」，
 * 改用 `SProChat/myChat` 里的同一行（`userJson.uid` 才是对端，`ban` 是屏蔽）。
 * 聊天信息页、聊天记录页、群资料编辑页共用这一份，避免三处各抄一遍回落。
 */
export function useChatRoom(chatid: number) {
  const bff = useBff()

  return useAsyncData(`chat-room-${chatid}`, async (): Promise<StarChatGroup | null> => {
    const res = await bff.get<{ code?: number; data?: StarChatGroup }>('/SProChat/groupInfo', { id: chatid })
    if (Number(res?.code) === 1 && res?.data) return res.data
    const rooms = await bff.get<{ code?: number; data?: StarChatGroup[] }>('/SProChat/myChat', {
      limit: 30,
      page: 1,
      order: 'lastTime'
    })
    return (rooms?.data || []).find((row) => Number(row.id) === chatid) ?? null
  })
}