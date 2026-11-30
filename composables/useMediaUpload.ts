type MediaUploadResult = {
  url: string
  poster: string
  error: string
}

type UploadResponse = {
  code?: number
  msg?: string
  data?: {
    url?: string
    poster?: string
    fileId?: number
  }
}

type TranscodeRow = {
  url?: string
  poster?: string
  fileId?: number
  status?: number
}

type UploadOptions = {
  /** 视频上传后是否等待异步转码完成 */
  waitVideo?: boolean
  /** 传给状态提示的文案，例如「视频转码中…」 */
  onProgress?: (text: string) => void
  /** 服务端没有给出 msg 时的默认提示 */
  errorText?: string
}

const MAX_BYTES = 10 * 1024 * 1024
const TRANSCODE_WAIT_MS = 4000
const TRANSCODE_MAX_TRIES = 30

/**
 * 统一媒体上传协议：图片、视频、音乐、附件都走同一个 `/api/upload`。
 * 视频可能是异步转码，upload 在 `waitVideo` 为 true 时轮询状态直到拿到 URL。
 */
export function useMediaUpload() {
  const api = useBff()

  async function waitTranscode(fileId: number, onProgress?: (text: string) => void): Promise<MediaUploadResult> {
    for (let i = 0; i < TRANSCODE_MAX_TRIES; i++) {
      if (i === 0) onProgress?.('视频转码中…')
      else await new Promise((resolve) => setTimeout(resolve, TRANSCODE_WAIT_MS))
      const res = await api.post<{ code?: number; msg?: string; data?: TranscodeRow }>('/upload/transcode/status', {
        fileId
      })
      if (Number(res?.code) !== 1) {
        return { url: '', poster: '', error: res?.msg || '视频状态查不到' }
      }
      const row = res?.data || {}
      const status = Number(row.status)
      if (status === 1 && row.url) {
        return { url: String(row.url), poster: String(row.poster || ''), error: '' }
      }
      if (status === 3 || status === -1) {
        return { url: '', poster: '', error: '视频处理失败，请重新上传' }
      }
    }
    return { url: '', poster: '', error: '视频转码超时，请稍后再试' }
  }

  async function upload(file: File, scene: string, options: UploadOptions = {}): Promise<MediaUploadResult> {
    if (file.size > MAX_BYTES) return { url: '', poster: '', error: '文件不能超过 10MB' }

    const body = new FormData()
    body.append('file', file)
    body.append('scene', scene)

    try {
      const res = await $fetch<UploadResponse>('/api/upload', { method: 'POST', body })
      if (Number(res?.code) !== 1) {
        return { url: '', poster: '', error: res?.msg || options.errorText || '文件没传上去' }
      }
      const data = res?.data || {}
      if (data.url) return { url: String(data.url), poster: String(data.poster || ''), error: '' }
      if (options.waitVideo && data.fileId != null) return waitTranscode(Number(data.fileId), options.onProgress)
      return { url: '', poster: '', error: options.errorText || '文件没传上去' }
    } catch {
      return { url: '', poster: '', error: options.errorText || '文件没传上去，换个小一点的试试' }
    }
  }

  return { upload }
}
