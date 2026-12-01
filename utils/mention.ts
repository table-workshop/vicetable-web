/**
 * `@[uid]` 提及协议：格式化、抽取、拼接与昵称缓存，逐条对齐 App `utils/mentionAt.js`。
 * 这一层只碰字符串与 localStorage；选人数据在 `composables/useMentionPicker`，
 * 会话里的昵称补全在 `composables/useChatMentions`。
 */

export interface MentionUser {
  uid: number
  name: string
  avatar: string
}

export const MENTION_RE = /@\[(\d+)\]/g

/** 昵称缓存：App 的 `mentionAtNameCache` 在网页端用同一个键名，换端登录也能复用 */
const CACHE_KEY = 'vt-mention-names'

function formatMention(uid: number): string {
  const id = Number(uid)
  return id ? '@[' + id + ']' : ''
}

/** 从一段文本抽取被 @ 的 uid（按出现顺序去重，丢掉 0） */
function extractMentionUids(text: string | undefined): number[] {
  const out: number[] = []
  const seen = new Set<number>()
  const source = String(text || '')
  source.replace(MENTION_RE, (_, token: string) => {
    const id = Number(token)
    if (id && !seen.has(id)) {
      seen.add(id)
      out.push(id)
    }
    return ''
  })
  return out
}

/** 多条文本合并后的 uid 集合（消息列表 / 评论串用） */
export function collectMentionUids(texts: Array<string | undefined>): number[] {
  const out: number[] = []
  const seen = new Set<number>()
  for (const text of texts) {
    for (const id of extractMentionUids(text)) {
      if (seen.has(id)) continue
      seen.add(id)
      out.push(id)
    }
  }
  return out
}

/**
 * 把选中的用户拼进草稿。对齐 App `buildMentionsText` + `appendMentionProtocol`：
 * 同 UID 去重、跳过自己、剥掉末尾用来触发面板的孤立 `@`、末尾补一个空格。
 */
export function appendMentions(existing: string, users: MentionUser[], skipUid = 0): string {
  const base = String(existing || '').replace(/@+$/, '')
  const seen = new Set(extractMentionUids(base))
  const parts: string[] = []
  for (const user of users) {
    const id = Number(user?.uid || 0)
    if (!id || id === skipUid || seen.has(id)) continue
    seen.add(id)
    parts.push(formatMention(id))
  }
  if (!parts.length) return base
  const next = base + parts.join(' ')
  return /\s$/.test(next) ? next : next + ' '
}

/** 展示名优先级与 App `pickUserDisplayName` 一致：screenName 先于 name */
export function userDisplayName(user: { name?: string; screenName?: string } | null | undefined): string {
  const screen = String(user?.screenName || '').trim()
  if (screen) return screen
  return String(user?.name || '').trim()
}

/** 展示名 + 注销/UID 兜底；App 的 spaceItem/comment 都走同一口径 */
export function userDisplayNameOr(
  user: { uid?: number; name?: string; screenName?: string } | null | undefined,
  fallback = '用户已注销'
): string {
  const label = userDisplayName(user)
  if (label) return label
  const uid = Number(user?.uid || 0)
  return uid ? `用户${uid}` : fallback
}

function readCache(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(CACHE_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : null
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {}
  } catch {
    return {}
  }
}

/** 当前缓存的 uid → 昵称表（SSR 下为空；缓存只是省一次 userInfo，不参与首屏） */
export function cachedMentionNames(): Record<string, string> {
  return readCache()
}

export function cacheMentionNames(users: MentionUser[]): void {
  if (typeof window === 'undefined' || !users.length) return
  const map = readCache()
  let dirty = false
  for (const user of users) {
    const id = String(Number(user?.uid || 0))
    const name = userDisplayName(user)
    if (!Number(id) || !name || map[id] === name) continue
    map[id] = name
    dirty = true
  }
  if (!dirty) return
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(map))
  } catch {
    /* 存不下就算了：昵称还能由会话里的 userJson 补 */
  }
}