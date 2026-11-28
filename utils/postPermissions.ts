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

const canDeletePost = (c: PostPermCtx) => c.isAuthor || effectivePurview(c) >= PURVIEW_MIN.EXECUTE
const canSetSectionTop = (c: PostPermCtx) => effectivePurview(c) >= PURVIEW_MIN.OPERATE
const canSetGlobalTop = (c: PostPermCtx) => effectivePurview(c) >= PURVIEW_MIN.GLOBAL
const canSetPostSwiper = (c: PostPermCtx) => effectivePurview(c) >= PURVIEW_MIN.GLOBAL
const canRecommendPost = (c: PostPermCtx) => effectivePurview(c) >= PURVIEW_MIN.OPERATE
const canLockPost = (c: PostPermCtx) => effectivePurview(c) >= PURVIEW_MIN.EXECUTE
const canDeleteComment = (c: PermCtx) => effectivePurview(c) >= PURVIEW_MIN.EXECUTE
const canReviewComment = (c: PermCtx) => effectivePurview(c) >= PURVIEW_MIN.REVIEW

/**
 * 帖子管理面板的按钮开关，键与 `components/post/PostAdminPanel.vue` 渲染的按钮一一对应。
 * App 的编辑页 / 审核列表页 / 移动版块网页端都没有，所以不生成 showEdit / showReview / showMove——
 * 不能在面板里留点了没反应或跳不出去的项。
 */
export function buildPostActionFlags(c: PostPermCtx) {
  return {
    showRecommend: canRecommendPost(c),
    showSectionTop: canSetSectionTop(c),
    showGlobalTop: canSetGlobalTop(c),
    showSwiper: canSetPostSwiper(c),
    showLock: canLockPost(c),
    showDelete: canDeletePost(c)
  }
}

export type SheetAction =
  | { key: 'copy'; label: '复制' }
  | { key: 'audit'; label: '通过审核' }
  | { key: 'delete'; label: '删除'; danger: true }

type CommentSheetCtx = PermCtx & {
  isOwnComment: boolean
  isLoggedIn: boolean
  commentStatus: number
  canCopy: boolean
}

/**
 * App buildCommentSheetActions 的顺序与条件。
 * App 的「举报」走帮助页私聊管理员、「封禁用户」走管理表单页，两者网页端都还没有对应页面，
 * 因此不生成。
 */
export function buildCommentSheetActions(c: CommentSheetCtx): SheetAction[] {
  const out: SheetAction[] = []
  if (c.canCopy) out.push({ key: 'copy', label: '复制' })
  if (canReviewComment(c) && c.commentStatus === 0) out.push({ key: 'audit', label: '通过审核' })
  if (canDeleteComment(c) || (c.isOwnComment && c.isLoggedIn)) out.push({ key: 'delete', label: '删除', danger: true })
  return out
}