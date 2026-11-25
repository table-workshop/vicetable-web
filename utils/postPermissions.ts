/**
 * 帖子 / 评论的操作权限：逐条对齐 App utils/forumPostPermissions.js。
 * 阈值不能改——App 与后台是一套（PURVIEW_MIN 就是后台 purview 的语义）。
 */
export const PURVIEW_MIN = { REVIEW: 1, EXECUTE: 2, OPERATE: 3, OWNER: 4, GLOBAL: 5 } as const

export const PURVIEW_ROLE_LIST: Record<number, string> = {
  1: '审核员',
  2: '执行员',
  3: '副圈主',
  4: '圈主',
  5: '圈主管理员'
}

export function isSiteAdmin(group?: string | null): boolean {
  const g = String(group || '').toLowerCase()
  return g === 'administrator' || g === 'editor'
}

/** 站点管理员直接拿 5，否则用后端返回的本圈 purview */
export function effectivePurview(group: string | null | undefined, purview: number): number {
  if (isSiteAdmin(group)) return PURVIEW_MIN.GLOBAL
  return Math.max(0, Number(purview) || 0)
}

export type PostPermCtx = {
  isAuthor: boolean
  purview: number
  group?: string | null
  status?: number
  isrecommend?: number | boolean | string
  isTop?: number | boolean | string
  isswiper?: number | boolean | string
}

export const canEditPost = (c: PostPermCtx) => c.isAuthor || c.purview >= PURVIEW_MIN.OPERATE
export const canDeletePost = (c: PostPermCtx) => c.isAuthor || c.purview >= PURVIEW_MIN.EXECUTE
export const canReviewPost = (c: PostPermCtx) => c.purview >= PURVIEW_MIN.REVIEW
export const canSetSectionTop = (c: PostPermCtx) => c.purview >= PURVIEW_MIN.OPERATE
export const canSetGlobalTop = (c: PostPermCtx) => c.purview >= PURVIEW_MIN.GLOBAL
export const canSetPostSwiper = (c: PostPermCtx) => c.purview >= PURVIEW_MIN.GLOBAL
export const canRecommendPost = (c: PostPermCtx) => c.purview >= PURVIEW_MIN.OPERATE
export const canLockPost = (c: PostPermCtx) => c.purview >= PURVIEW_MIN.EXECUTE
export const canBanUser = (c: PostPermCtx) => c.purview >= PURVIEW_MIN.GLOBAL
export const canDeleteComment = (c: PostPermCtx) => c.purview >= PURVIEW_MIN.EXECUTE
export const canReviewComment = (c: PostPermCtx) => c.purview >= PURVIEW_MIN.REVIEW

/** App buildPostActionFlags：管理菜单按这个决定显示哪些项 */
export function buildPostActionFlags(c: PostPermCtx) {
  const isTop = Number(c.isTop || 0)
  return {
    showEdit: canEditPost(c),
    showDelete: canDeletePost(c),
    showReview: canReviewPost(c),
    showRecommend: canRecommendPost(c),
    showSectionTop: canSetSectionTop(c),
    showGlobalTop: canSetGlobalTop(c),
    showTop: isTop === 1 || isTop === 2,
    showSwiper: canSetPostSwiper(c),
    showLock: canLockPost(c),
    showBan: canBanUser(c)
  }
}

export type CommentSheetCtx = {
  group?: string | null
  purview: number
  isOwnComment: boolean
  isLoggedIn: boolean
  commentStatus: number
  canCopy: boolean
}

export type SheetAction =
  | { key: 'report'; label: '举报' }
  | { key: 'copy'; label: '复制' }
  | { key: 'audit'; label: '通过审核' }
  | { key: 'ban'; label: '封禁用户' }
  | { key: 'delete'; label: '删除'; danger: true }

/** App buildCommentSheetActions 的顺序与条件 */
export function buildCommentSheetActions(c: CommentSheetCtx): SheetAction[] {
  const out: SheetAction[] = []
  const perm: PostPermCtx = { isAuthor: false, purview: c.purview, group: c.group }
  if (c.isLoggedIn && !c.isOwnComment) out.push({ key: 'report', label: '举报' })
  if (c.canCopy) out.push({ key: 'copy', label: '复制' })
  if (canReviewComment(perm) && c.commentStatus === 0) out.push({ key: 'audit', label: '通过审核' })
  if (isSiteAdmin(c.group)) out.push({ key: 'ban', label: '封禁用户' })
  if (canDeleteComment(perm) || (c.isOwnComment && c.isLoggedIn)) out.push({ key: 'delete', label: '删除', danger: true })
  return out
}