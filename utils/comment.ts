import type { StarComment } from '~/types/starpro'
import { renderComment } from '~/utils/richText'

/**
 * 楼中楼引用的上一层。
 * 后端 `parentJson` 实测是 `{ id, text, username }`（没有 userJson、没有 pic），
 * 与 App `pages/components/postCommentItem.vue:283-286` 读 `parentCommentAuthor` 一致。
 */
export function parseParent(c: StarComment): (StarComment & { username?: string }) | null {
  const raw = c.parentJson
  if (!raw) return null
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as StarComment & { username?: string }
    } catch {
      return null
    }
  }
  return raw as StarComment & { username?: string }
}

/** 有 parent 才渲染引用块（App `v-if="item.parent>0 && isContent"`） */
export function hasParent(c: StarComment): boolean {
  return Number(c.parent || 0) > 0 && !!parseParent(c)
}

export function parentName(c: StarComment): string {
  const p = parseParent(c)
  return p?.userJson?.name || p?.username || '上一层'
}

export function parentHtml(c: StarComment, names: Record<string, string>): string {
  const p = parseParent(c)
  if (!p?.text || p.text === '[图片]') return ''
  return renderComment(p.text, names)
}

export function parentPics(c: StarComment): string[] {
  return (parseParent(c)?.pic || '').split('||').filter(Boolean)
}

export function commentHtml(c: StarComment, names: Record<string, string>): string {
  return renderComment(c.text || '', names)
}

/** 评论配图用 `||` 拼（App `itemPicArray = item.pic.split('||')`） */
export function commentPics(c: StarComment): string[] {
  return (c.pic || '').split('||').filter(Boolean)
}

/** 作者 uid：后端有的行只带 `uid`，有的带 `userJson.uid` */
export function commentUid(c: StarComment): number {
  return Number(c.uid || c.userJson?.uid || 0)
}
