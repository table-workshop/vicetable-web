import type { AuthUser, StarComment, StarPost, StarSectionDetail } from '~/types/starpro'
import { renderRich, type RichCtx } from '~/utils/richText'
import { effectivePurview } from '~/utils/postPermissions'
import { cachedMentionNames, userDisplayName } from '~/utils/mention'

/**
 * 正文首图当首屏视觉；同一张图不再在正文里重复渲染。
 * 视频/音频/附件占位图（`alt="…|type=video"`）的 src 只是封面，不能当首图，
 * 否则正文里真正的媒体会被 `textWithoutLead` 一起删掉。
 */
export function leadImageOf(post: StarPost | null): string {
  const raw = post?.text || ''
  const block = /^\s*<p>\s*<img\b([^>]*)>\s*<\/p>/i.exec(raw)
  if (!block) return ''
  const attrs = block[1]
  if (/\balt\s*=\s*("[^"]*type\s*=[^"]*"|'[^']*type\s*=[^']*')/i.test(attrs)) return ''
  const src = /\bsrc\s*=\s*("([^"]+)"|'([^']+)')/i.exec(attrs)
  return src ? src[2] || src[3] || '' : ''
}

export interface PostVideo {
  src: string
  poster: string
}

/** 帖子顶层的视频字段；用于 App 端只写 videos、正文没有占位图的老数据 */
export function postVideoOf(post: StarPost | null): PostVideo | null {
  const rows = Array.isArray(post?.videos) ? post.videos : []
  const first = rows.find(Boolean)
  const row = first && typeof first === 'object' ? first : null
  const src = String(row?.src || (typeof first === 'string' ? first : '') || post?.videoUrl || '').trim()
  if (!src) return null
  const poster = String(row?.poster || post?.videoPoster || post?.videoimg || '').trim()
  return { src, poster: poster === '#' ? '' : poster }
}

/**
 * 正文里已经有可渲染的视频时，不再重复渲染顶层视频。
 * 占位图必须自带合法 `src` 才能通过 sanitizeRichHtml；App 端老数据会写 `src="#"`，
 * 这种占位图会被白名单整段丢掉，只能回落到顶层 videos。
 */
export function hasInlineVideo(post: StarPost | null): boolean {
  const raw = post?.text || ''
  if (/<video\b[^>]*\bsrc\s*=\s*["'](?:https?:)?\/\//i.test(raw)) return true
  for (const tag of raw.match(/<img\b[^>]*>/gi) || []) {
    const src = /\bsrc\s*=\s*("([^"]*)"|'([^']*)')/i.exec(tag)
    const srcValue = (src?.[2] || src?.[3] || '').trim()
    if (!/^(https?:)?\/\//i.test(srcValue) && !srcValue.startsWith('/')) continue
    const alt = /\balt\s*=\s*("([^"]*)"|'([^']*)')/i.exec(tag)
    const altValue = alt?.[2] || alt?.[3] || ''
    if (/type\s*=\s*video/i.test(altValue)) return true
  }
  return false
}

function textWithoutLead(post: StarPost | null, lead: string): string {
  const raw = post?.text || ''
  return lead ? raw.replace(/^\s*<p>\s*<img[^>]*>\s*<\/p>/i, '') : raw
}

interface RichOptions extends Omit<RichCtx, 'isComment' | 'markdown'> {
  commented: boolean
}

export function bodyHtmlOf(post: StarPost | null, lead: string, o: RichOptions): string {
  return renderRich(textWithoutLead(post, lead), {
    ...o,
    isComment: o.commented,
    // App `pages/forum/info.vue:199,219`：`isMd == 1` 才让 mp-html 按 Markdown 解析
    markdown: Number(post?.isMd || 0) === 1
  })
}

/**
 * 整页可见性（App `pages/forum/info.vue:171-205` 的四种分支）。
 * 只有圈子 slug 是 `vip` / `lv4` 才会锁；本站两个圈子 slug 都是空串，正常不触发。
 */
export type PageGate = 'none' | 'login' | 'vip' | 'level'

export function pageGate(input: {
  section: StarSectionDetail | null
  isAuthor: boolean
  purview: number
  logged: boolean
  me: AuthUser | null
}): PageGate {
  const slug = String(input.section?.slug || '')
  if (slug !== 'vip' && slug !== 'lv4') return 'none'
  if (input.isAuthor || input.purview >= 1) return 'none'
  if (!input.logged) return 'login'
  if (slug === 'vip') return Number(input.me?.isvip || 0) > 0 ? 'none' : 'vip'
  // App 用 `experience < 200` 判 4 级（utils/api.js:1743 getLever：200~500 才是 4 级）
  return Number(input.me?.experience || 0) >= 200 ? 'none' : 'level'
}

/** @[uid] 的昵称表：已加载评论的作者 + 楼主 + 自己，再补选人时缓存过的人 */
export function mentionNamesOf(
  comments: StarComment[],
  post: StarPost | null,
  me: AuthUser | null
): Record<string, string> {
  const map: Record<string, string> = {}
  // 只补空缺，不让后写的人覆盖前面已拿到的昵称：当前登录用户的 name 可能是账号
  const put = (uid: unknown, name: unknown) => {
    const key = String(Number(uid || 0))
    const label = String(name || '').trim()
    if (!key || key === '0' || !label) return
    const current = map[key]
    const numeric = (value: string) => /^\d+$/.test(value)
    // 空缺、仍是 uid、或现有只是纯数字账号时，才接受新昵称
    if (!current || current === key || (numeric(current) && !numeric(label))) map[key] = label
  }
  for (const c of comments) put(c.userJson?.uid, userDisplayName(c.userJson))
  put(post?.userJson?.uid, userDisplayName(post?.userJson))
  put(me?.uid, userDisplayName(me))
  // 刚 @ 的人在评论作者里未必出现（对方还没回），缓存能立刻给出昵称，省一次 userInfo
  for (const [uid, name] of Object.entries(cachedMentionNames())) put(uid, name)
  return map
}

/** 圈子权限：取该帖子所属圈子的那条任命，站点管理员按 App 的 effectiveSectionPurview 拿 5 */
export function purviewOf(
  purviews: { sectionId: number; purview: number }[],
  sectionId: unknown,
  group?: string | null
): number {
  const hit = purviews.find((p) => Number(p.sectionId) === Number(sectionId))
  return effectivePurview({ purview: hit?.purview, group })
}
