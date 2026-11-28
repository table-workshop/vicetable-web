/**
 * 帖子 / 评论的操作权限：逐条对齐 App utils/forumPostPermissions.js。
 * 阈值不能改——App 与后台是一套（PURVIEW_MIN 就是后台 purview 的语义）。
 */
const PURVIEW_MIN = { REVIEW: 1, EXECUTE: 2, OPERATE: 3, OWNER: 4, GLOBAL: 5 } as const

/** 站点管理员：App utils/moderatorPurview.js:7 只认 administrator / editor 两个组 */
const SITE_ADMIN_GROUPS = ['administrator', 'editor']
const isSiteAdmin = (group?: string | null): boolean => SITE_ADMIN_GROUPS.includes(String(group || '').toLowerCase())

type PermCtx = { purview?: number | null; group?: string | null }

/**
 * 本圈权限（App `effectiveSectionPurview`）：站点管理员直接拿 5，
 * 否则用后端按 uid + 圈子返回的那条 purview。
 * 页面算「这条帖子我能干什么」时都从这里取，别再各写一遍。
 */
export function effectivePurview(c: PermCtx): number {
  if (isSiteAdmin(c.group)) return PURVIEW_MIN.GLOBAL
  return Number(c.purview) || 0
}

type PostPermCtx = PermCtx & { isAuthor: boolean }

const canEditPost = (c: PostPermCtx) => c.isAuthor || effectivePurview(c) >= PURVIEW_MIN.OPERATE
const canDeletePost = (c: PostPermCtx) => c.isAuthor || effectivePurview(c) >= PURVIEW_MIN.EXECUTE
const canSetSectionTop = (c: PostPermCtx) => effectivePurview(c) >= PURVIEW_MIN.OPERATE
const canSetGlobalTop = (c: PostPermCtx) => effectivePurview(c) >= PURVIEW_MIN.GLOBAL
const canSetPostSwiper = (c: PostPermCtx) => effectivePurview(c) >= PURVIEW_MIN.GLOBAL
const canRecommendPost = (c: PostPermCtx) => effectivePurview(c) >= PURVIEW_MIN.OPERATE
/** 锁定 / 解锁：App `pages/forum/info.vue:107-121` 的门禁是 `myPurview > 0`（审核员起），不是执行员 */
const canLockPost = (c: PostPermCtx) => effectivePurview(c) >= PURVIEW_MIN.REVIEW
const canDeleteComment = (c: PermCtx) => effectivePurview(c) >= PURVIEW_MIN.EXECUTE
const canReviewComment = (c: PermCtx) => effectivePurview(c) >= PURVIEW_MIN.REVIEW

/**
 * 帖子「更多」菜单的项，键与 `components/post/PostAdminPanel.vue` 一一对应：
 * `showReport`（非作者）/ `showEdit` 属于普通用户那一段，其余是管理段。
 * App 的审核列表页、移动版块网页端没有对应页面，仍不生成 showReview / showMove。
 */
export function buildPostActionFlags(c: PostPermCtx) {
  return {
    showReport: !c.isAuthor,
    showEdit: canEditPost(c),
    showRecommend: canRecommendPost(c),
    showSectionTop: canSetSectionTop(c),
    showGlobalTop: canSetGlobalTop(c),
    showSwiper: canSetPostSwiper(c),
    showLock: canLockPost(c),
    showDelete: canDeletePost(c)
  }
}

/** 管理段（决定菜单按钮显示「管理 N」还是「更多」）；删除帖子是作者自己的动作，不计入 */
const ADMIN_FLAGS = ['showRecommend', 'showSectionTop', 'showGlobalTop', 'showSwiper', 'showLock'] as const

export function countAdminFlags(flags: ReturnType<typeof buildPostActionFlags>): number {
  return ADMIN_FLAGS.filter((k) => flags[k]).length
}

export type SheetAction =
  | { key: 'report'; label: '举报' }
  | { key: 'copy'; label: '复制' }
  | { key: 'audit'; label: '通过审核' }
  | { key: 'delete'; label: '删除'; danger: true }

type CommentSheetCtx = PermCtx & {
  canReport: boolean
  isOwnComment: boolean
  isLoggedIn: boolean
  commentStatus: number
  canCopy: boolean
}

/**
 * App `utils/forumPostPermissions.js:155 buildCommentSheetActions` 的顺序与条件。
 * 「举报」跳 `pages/report.vue`（私聊管理员），「封禁用户」网页端没有对应入口，仍不生成。
 */
export function buildCommentSheetActions(c: CommentSheetCtx): SheetAction[] {
  const out: SheetAction[] = []
  if (c.canReport) out.push({ key: 'report', label: '举报' })
  if (c.canCopy) out.push({ key: 'copy', label: '复制' })
  if (canReviewComment(c) && c.commentStatus === 0) out.push({ key: 'audit', label: '通过审核' })
  if (canDeleteComment(c) || (c.isOwnComment && c.isLoggedIn)) out.push({ key: 'delete', label: '删除', danger: true })
  return out
}