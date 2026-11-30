import type { StarComment, StarPost, StarSpace } from '~/types/starpro'
import { commentUid } from '~/utils/comment'
import { commentToText, richToText } from '~/utils/richText'
import { clipText } from '~/utils/text'

/**
 * 举报链接：网页端举报走 `pages/report.vue`（私聊管理员），
 * 原因预填格式照 App `utils/commentReport.js:24 buildCommentReportTitle`。
 */
const PREVIEW_MAX = 50

function withReason(from: string, reason: string): string {
  return `/report?from=${encodeURIComponent(from)}&reason=${encodeURIComponent(reason)}`
}

/** App `pages/forum/info.vue:1664 toJb(title)`：非作者才有「举报帖子」 */
export function postReportTo(id: number, post: StarPost | null): string {
  const title = clipText(post?.title, PREVIEW_MAX) || '无标题'
  return withReason(`/post/${id}`, `举报帖子(ID:${id})：${title}`)
}

/** App `utils/commentReport.js:26`：`帖子评论(ID:id)：UID:uid，作者：正文前 50 字` */
export function commentReportTo(postId: number, c: StarComment, names: Record<string, string> = {}): string {
  const text = commentToText(c.text || '', names) || '[图片]'
  const preview = clipText(text, PREVIEW_MAX)
  const uid = commentUid(c)
  const author = c.userJson?.name || '匿名用户'
  const uidPart = uid ? `UID:${uid}，` : ''
  return withReason(`/post/${postId}`, `帖子评论(ID:${c.id})：${uidPart}${author}：${preview}`)
}

/** App `pages/space/info.vue:69 toJb(markHtml(spaceInfo.text))`：非本人、非管理员才有「举报」 */
export function spaceReportTo(id: number, space: StarSpace | null, names: Record<string, string> = {}): string {
  const preview = clipText(richToText(space?.text || '', names), PREVIEW_MAX) || '[无正文]'
  return withReason(`/space/${id}`, `动态(ID:${id})：${preview}`)
}

/**
 * App `utils/commentReport.js:20 buildCommentReportTitle('space', …)`：
 * `动态评论(ID:id)：UID:uid，作者：正文前 50 字`。
 */
export function spaceCommentReportTo(spaceId: number, c: StarSpace, names: Record<string, string> = {}): string {
  const text = commentToText(c.text || '', names) || '[图片]'
  const preview = clipText(text, PREVIEW_MAX)
  const uid = commentUid(c)
  const author = c.userJson?.name || '匿名用户'
  const uidPart = uid ? `UID:${uid}，` : ''
  return withReason(`/space/${spaceId}`, `动态评论(ID:${c.id})：${uidPart}${author}：${preview}`)
}

/** App `pages/contents/userinfo.vue:1160 toJb(title=昵称)`（`type=user`）：举报用户 */
export function userReportTo(uid: number, name: string): string {
  return withReason(`/user/${uid}`, `举报用户(ID:${uid})：${clipText(name, PREVIEW_MAX) || '未命名'}`)
}
