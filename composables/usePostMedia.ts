import type { StarPost } from '~/types/starpro'

/** 后端 images 是 JSON 数组（无图为 []），与 App `list[i].images.length` 的假设一致 */
export function postImages(post: StarPost): string[] {
  const raw = (post as unknown as { images?: unknown }).images
  if (!Array.isArray(raw)) return []
  return raw.filter(Boolean).map(String)
}

/** 封面：首图，没有图就用视频封面 */
export function postCover(post: StarPost): string {
  return postImages(post)[0] || (post as unknown as { videoimg?: string }).videoimg || ''
}

export function postMode(post: StarPost): 'gallery' | 'thumb' | 'plain' {
  const n = postImages(post).length
  if (n >= 2) return 'gallery'
  if (n === 1) return 'thumb'
  return 'plain'
}