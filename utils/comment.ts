import { renderComment } from '~/utils/richText'
import { userDisplayName } from '~/utils/mention'
import { splitPics } from '~/utils/postMedia'

/**
 * 「能当评论看的一行」：帖子评论 `StarComment` 与动态评论 `StarSpace` 都满足。
 * 两者的差别只有楼中楼判据 —— 帖子看 `parent>0`，动态只看有没有 `parentJson`。
 */
type CommentRow = {
  uid?: number
  text?: string
  /** `||` 分隔的图片串（App `itemPicArray = item.pic.split('||')`） */
  pic?: string
  /** 楼中楼标记（只有帖子评论带） */
  parent?: number
  parentJson?: unknown
  userJson?: { name?: string; screenName?: string; uid?: number } | null
}

type ParentComment = {
  id?: number
  text?: string
  username?: string
  pic?: string
  userJson?: { name?: string; screenName?: string } | null
}

/**
 * 楼中楼引用的上一层。
 * 后端 `parentJson` 实测是 `{ id, text, username }`（没有 userJson、没有 pic），
 * 与 App `pages/components/postCommentItem.vue:283-286` 读 `parentCommentAuthor` 一致。
 */
function parseParent(raw: unknown): ParentComment | null {
  if (!raw) return null
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as ParentComment
    } catch {
      return null
    }
  }
  return raw as ParentComment
}

/** 上一层（不判 `parent` 标记，动态评论用这个） */
export function parentOf(c: CommentRow): ParentComment | null {
  return parseParent(c.parentJson)
}

/** 帖子评论的渲染判据：`parent>0` 且真的带得回来（App `v-if="item.parent>0 && isContent"`） */
export function hasParent(c: CommentRow): boolean {
  return Number(c.parent || 0) > 0 && !!parentOf(c)
}

export function parentName(c: CommentRow): string {
  const p = parentOf(c)
  return p?.username || userDisplayName(p?.userJson) || '上一层'
}

export function parentHtml(c: CommentRow, names: Record<string, string>): string {
  const p = parentOf(c)
  if (!p?.text || p.text === '[图片]') return ''
  return renderComment(p.text, names)
}

export function parentPics(c: CommentRow): string[] {
  return splitPics(parentOf(c)?.pic)
}

export function commentHtml(c: CommentRow, names: Record<string, string>): string {
  return renderComment(c.text || '', names)
}

export function commentPics(c: CommentRow): string[] {
  return splitPics(c.pic)
}

/** 作者 uid：后端有的行只带 `uid`，有的带 `userJson.uid` */
export function commentUid(c: CommentRow): number {
  return Number(c.uid || c.userJson?.uid || 0)
}