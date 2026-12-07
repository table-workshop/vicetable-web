/**
 * 全站图片预览：一个共享灯箱状态，任何页面把图片地址交给 open() 即可。
 *
 * 只保存展示信息，不碰图片文件本身；图片地址来自当前页面已经渲染的 img，
 * 所以鉴权、相对路径和 CDN 规则都沿用页面原来的 URL。
 */
export type ImagePreviewInput = string | { src: string; alt?: string }

export interface PreviewImage {
  src: string
  alt: string
}

interface ImagePreviewState {
  open: boolean
  images: PreviewImage[]
  index: number
  scale: number
  x: number
  y: number
}

const MIN_SCALE = 1
const MAX_SCALE = 5
const SCALE_STEP = 0.25
const BODY_CLASS = 'imgview-open'

function emptyState(): ImagePreviewState {
  return { open: false, images: [], index: 0, scale: 1, x: 0, y: 0 }
}

function normalize(input: ImagePreviewInput): PreviewImage | null {
  if (typeof input === 'string') {
    const src = input.trim()
    return src ? { src, alt: '' } : null
  }
  const src = String(input?.src || '').trim()
  return src ? { src, alt: String(input?.alt || '') } : null
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function setScrollLock(locked: boolean) {
  if (!import.meta.client) return
  document.documentElement.classList.toggle(BODY_CLASS, locked)
}

export function useImagePreview() {
  const state = useState<ImagePreviewState>('image-preview', emptyState)
  const count = computed(() => state.value.images.length)
  const current = computed<PreviewImage | null>(() => state.value.images[state.value.index] || null)

  function show(index: number) {
    if (!count.value) return
    state.value.index = (index + count.value) % count.value
    state.value.scale = 1
    state.value.x = 0
    state.value.y = 0
  }

  function open(input: ImagePreviewInput | ImagePreviewInput[], index = 0) {
    const list = (Array.isArray(input) ? input : [input])
      .map(normalize)
      .filter((item): item is PreviewImage => Boolean(item))
    if (!list.length) return
    state.value = {
      open: true,
      images: list,
      index: clamp(Math.round(index), 0, list.length - 1),
      scale: 1,
      x: 0,
      y: 0
    }
    setScrollLock(true)
  }

  function close() {
    state.value.open = false
    state.value.scale = 1
    state.value.x = 0
    state.value.y = 0
    setScrollLock(false)
  }

  function next() {
    if (count.value > 1) show(state.value.index + 1)
  }

  function previous() {
    if (count.value > 1) show(state.value.index - 1)
  }

  function zoomBy(delta: number) {
    if (!state.value.open) return
    state.value.scale = clamp(
      Math.round((state.value.scale + delta) * 100) / 100,
      MIN_SCALE,
      MAX_SCALE
    )
    if (state.value.scale === MIN_SCALE) {
      state.value.x = 0
      state.value.y = 0
    }
  }

  function resetZoom() {
    state.value.scale = 1
    state.value.x = 0
    state.value.y = 0
  }

  function toggleZoom() {
    if (state.value.scale > 1) resetZoom()
    else zoomBy(1)
  }

  return {
    state,
    count,
    current,
    minScale: MIN_SCALE,
    maxScale: MAX_SCALE,
    step: SCALE_STEP,
    open,
    close,
    next,
    previous,
    zoomBy,
    resetZoom,
    toggleZoom
  }
}
