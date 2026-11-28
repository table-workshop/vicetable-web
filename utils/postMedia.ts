import type { StarPost } from '~/types/starpro'

/** 多图字段统一用 `||` 拼接（动态 picList、评论 pic、通知 pic），拆法只有这一处 */
export function splitPics(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((s) => String(s || '').trim()).filter(Boolean)
  return String(raw ?? '')
    .split('||')
    .map((s) => s.trim())
    .filter(Boolean)
}

/** 后端 images 是 JSON 数组（无图为 []），与 App `list[i].images.length` 的假设一致 */
export function postImages(post: StarPost): string[] {
  const raw = post.images
  if (!Array.isArray(raw)) return []
  return raw.filter(Boolean).map(String)
}
