import type { StarPost } from '~/types/starpro'

/** 后端 images 可能是数组、逗号分隔串或空白分隔串；统一成数组 */
export function postImages(post: StarPost): string[] {
  const raw = (post as unknown as { images?: unknown }).images
  if (!raw) return []
  if (Array.isArray(raw)) return raw.filter(Boolean).map(String)
  if (typeof raw === 'string') return raw.split(/[\s,]+/).filter(Boolean)
  return []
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