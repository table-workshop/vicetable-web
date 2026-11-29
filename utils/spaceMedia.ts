import { splitPics } from '~/utils/postMedia'

/**
 * 动态 `pic` 在视频场景的存法（App `utils/spaceVideoPic.js`）：
 * 优先 `播放地址___封面地址`，历史数据用 `播放地址||封面地址`。
 * 图片场景仍是 `||` 拼的多图，所以只在前段像视频地址时才按视频解析。
 */
const VIDEO_SEP = '___'
const VIDEO_EXT = /\.(mp4|m3u8|mov|webm)(\?|#|$)/i
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp)(\?|#|$)/i

function isVideoUrl(raw: unknown): boolean {
  const s = String(raw ?? '')
  return VIDEO_EXT.test(s) || /\/video\//i.test(s)
}

function isImageUrl(raw: unknown): boolean {
  return IMAGE_EXT.test(String(raw ?? ''))
}

/** 写入动态时用的视频串：有封面就 `播放地址___封面地址`，否则只写播放地址 */
export function spaceVideoPic(url: string, poster?: string): string {
  const play = String(url || '')
  const cover = String(poster || '')
  return cover ? play + VIDEO_SEP + cover : play
}

export function parseSpaceVideoPic(raw: unknown): { url: string; poster: string } {
  const s = String(raw ?? '')
  if (!s) return { url: '', poster: '' }
  let i = s.indexOf(VIDEO_SEP)
  if (i !== -1) return { url: s.slice(0, i), poster: s.slice(i + VIDEO_SEP.length) }
  i = s.indexOf('||')
  if (i === -1) return { url: s, poster: '' }
  return { url: s.slice(0, i), poster: s.slice(i + 2) }
}

/** 顶层视频或转发的视频：type=4 优先，历史数据里 type 缺失但 pic 是视频也认 */
export function spaceVideo(item: { type?: number | string; pic?: string } | null | undefined) {
  if (!item?.pic) return { url: '', poster: '' }
  const parsed = parseSpaceVideoPic(item.pic)
  if (Number(item.type) === 4 || isVideoUrl(parsed.url)) return parsed
  return { url: '', poster: '' }
}

/**
 * 图片列表：视频动态不拆；`video___poster` / `video||poster` 这种视频串整条跳过；
 * 与 App `splitSpaceForwardPicList()` 的判定保持一致。
 */
export function spaceImagePics(type: number | string | undefined, pic: unknown): string[] {
  if (Number(type) === 4) return []
  const raw = String(pic ?? '')
  if (!raw) return []
  if (raw.includes(VIDEO_SEP)) {
    const { url } = parseSpaceVideoPic(raw)
    if (isVideoUrl(url)) return []
  }
  const parts = splitPics(raw)
  if (parts.length === 2 && isVideoUrl(parts[0]) && isImageUrl(parts[1])) return []
  return parts.filter((p) => !isVideoUrl(p))
}

export function spaceForwardMedia(fj: { type?: number | string; pic?: string } | null | undefined) {
  const video = spaceVideo(fj)
  return {
    video: video.url,
    poster: video.poster,
    pics: spaceImagePics(fj?.type, fj?.pic)
  }
}