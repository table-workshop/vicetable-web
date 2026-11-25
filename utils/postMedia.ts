import type { StarPost } from '~/types/starpro'

/** 后端 images 是 JSON 数组（无图为 []），与 App `list[i].images.length` 的假设一致 */
export function postImages(post: StarPost): string[] {
  const raw = post.images
  if (!Array.isArray(raw)) return []
  return raw.filter(Boolean).map(String)
}
