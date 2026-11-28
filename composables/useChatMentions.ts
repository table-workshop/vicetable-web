/**
 * 会话里 @[uid] 的昵称表：消息自带的 `userJson` + 我 + 选人缓存，缺的再按 `userInfo` 补。
 * 对齐 App `utils/mentionAt.js` 的 `resolveMentionNameMap`：一次最多补 20 个，
 * 补不到的记进 `tried`，别让 3 秒轮询把同一个 uid 反复问。
 */
import type { StarChatMsg } from '~/types/starpro'
import {
  cacheMentionNames,
  cachedMentionNames,
  collectMentionUids,
  userDisplayName,
  type MentionUser
} from '~/utils/mention'

interface NameRow {
  uid?: number
  name?: string
  screenName?: string
  avatar?: string
}

const RESOLVE_BATCH = 20

export function useChatMentions(messages: Ref<StarChatMsg[] | undefined>) {
  const bff = useBff()
  const auth = useAuth()

  /** 接口补来的昵称；写进缓存只是给下次进页面省一轮请求 */
  const extra = ref<Record<string, string>>({})
  const pending = new Set<number>()
  const tried = new Set<number>()

  const names = computed<Record<string, string>>(() => {
    const map: Record<string, string> = { ...cachedMentionNames(), ...extra.value }
    const me = auth.user
    if (me?.uid) map[String(me.uid)] = userDisplayName(me) || `用户${me.uid}`
    for (const msg of messages.value || []) {
      const user = msg.userJson
      if (!user?.uid) continue
      const name = userDisplayName(user)
      if (name) map[String(user.uid)] = name
    }
    return map
  })

  async function resolve() {
    if (import.meta.server) return
    const texts = (messages.value || []).map((msg) => msg.text)
    const need = collectMentionUids(texts)
      .filter((uid) => !names.value[String(uid)] && !pending.has(uid) && !tried.has(uid))
      .slice(0, RESOLVE_BATCH)
    if (!need.length) return
    for (const uid of need) pending.add(uid)

    const found: MentionUser[] = []
    await Promise.all(
      need.map(async (uid) => {
        const res = await bff.get<{ code?: number; data?: NameRow }>('/SProUsers/userInfo', { key: uid })
        if (!res || Number(res.code) !== 1 || !res.data) return
        const rid = Number(res.data.uid || uid)
        const name = userDisplayName(res.data) || `用户${rid}`
        found.push({ uid: rid, name, avatar: String(res.data.avatar || '') })
        extra.value = { ...extra.value, [String(rid)]: name }
      })
    )

    if (found.length) cacheMentionNames(found)
    for (const uid of need) {
      pending.delete(uid)
      // 只有真拿到了昵称才允许将来再问；失败的留在 tried 里
      if (!found.some((user) => user.uid === uid)) tried.add(uid)
    }
  }

  watch(
    () => messages.value,
    () => {
      void resolve()
    },
    { deep: true, immediate: true }
  )

  return { names }
}