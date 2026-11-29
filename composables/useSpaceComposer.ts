import { spaceVideoPic } from '~/utils/spaceMedia'

export type SpaceMode = 0 | 4

type UploadResponse = {
  code?: number
  msg?: string
  data?: {
    url?: string
    poster?: string
    fileId?: number
    status?: number
  }
}

type TranscodeRow = {
  url?: string
  poster?: string
  fileId?: number
  status?: number
}

/** 动态视频是否还在转码：最多等 2 分钟，和 App 上传视频的异步处理保持同一耐心 */
const TRANSCODE_WAIT_MS = 4000
const TRANSCODE_MAX_TRIES = 30
const MAX_VIDEO_BYTES = 10 * 1024 * 1024

/**
 * 发布动态的取数/上传/提交流程。
 * 页面只负责表单呈现；协议的换行编码、图片 `||` 拼接与视频 `___` 拼接都收在这里。
 */
export function useSpaceComposer(initialMode: SpaceMode = 0) {
  const api = useBff()
  const uploader = useImageUpload()

  const mode = ref<SpaceMode>(initialMode)
  const text = ref('')
  const pics = ref<string[]>([])
  const videoUrl = ref('')
  const videoPoster = ref('')
  const onlyMe = ref(false)
  const busy = ref(false)
  const uploading = ref(false)
  const msg = ref('')

  /** App `addSpace:613` 只校验正文非空；视频动态额外要求视频已上传 */
  const canSubmit = computed(() => {
    if (!text.value.trim()) return false
    return mode.value === 0 || Boolean(videoUrl.value)
  })
  const submitLabel = computed(() => (busy.value ? '发送中' : mode.value === 4 ? '发布视频' : '发布'))

  function setMode(next: SpaceMode) {
    if (mode.value === next) return
    mode.value = next
    msg.value = ''
  }

  async function addImages(files: File[], room: number) {
    if (!files.length || uploading.value) return
    uploading.value = true
    try {
      for (const file of files.slice(0, room)) {
        if (!file.type.startsWith('image/')) {
          msg.value = '只收图片'
          continue
        }
        const out = await uploader.upload(file, 'space')
        if (out.error) {
          msg.value = out.error
          continue
        }
        pics.value.push(out.url)
      }
    } finally {
      uploading.value = false
    }
  }

  function removePic(index: number) {
    pics.value.splice(index, 1)
  }

  async function waitTranscode(fileId: number): Promise<TranscodeRow> {
    for (let i = 0; i < TRANSCODE_MAX_TRIES; i++) {
      await new Promise((resolve) => setTimeout(resolve, TRANSCODE_WAIT_MS))
      const res = await api.post<{ code?: number; data?: TranscodeRow }>('/upload/transcode/status', { fileId })
      const data = res?.data
      if (res?.code === 1 && Number(data?.status) === 1 && data?.url) return data
      if (Number(data?.status) === 3 || Number(data?.status) === -1) {
        throw new Error('视频处理失败，请重新上传')
      }
    }
    throw new Error('视频转码超时，请稍后再试')
  }

  async function uploadVideo(file: File) {
    if (mode.value !== 4 || uploading.value) return
    if (!file.type.startsWith('video/')) {
      msg.value = '只收视频文件'
      return
    }
    if (file.size > MAX_VIDEO_BYTES) {
      msg.value = '视频不能超过 10MB'
      return
    }

    uploading.value = true
    msg.value = ''
    try {
      const form = new FormData()
      form.append('file', file)
      form.append('scene', 'post_video')
      const res = await $fetch<UploadResponse>('/api/upload', { method: 'POST', body: form })
      if (res?.code !== 1) {
        msg.value = res?.msg || '视频没传上去，再试一次'
        return
      }

      let data: TranscodeRow = res.data || {}
      if (!data.url) {
        if (!data.fileId) {
          msg.value = '视频没传上去，再试一次'
          return
        }
        data = await waitTranscode(data.fileId)
      }
      if (!data?.url) {
        msg.value = '视频没传上去，再试一次'
        return
      }
      videoUrl.value = data.url
      videoPoster.value = data.poster || ''
      msg.value = data.poster ? '' : '视频传好了，暂时没有封面，详情页会先显示播放按钮'
    } catch (error) {
      msg.value = error instanceof Error && error.message ? error.message : '视频没传上去，再试一次'
    } finally {
      uploading.value = false
    }
  }

  function removeVideo() {
    videoUrl.value = ''
    videoPoster.value = ''
  }

  async function submit() {
    if (busy.value || !canSubmit.value) return
    if (!text.value.trim()) {
      msg.value = '请输入动态内容'
      return
    }
    if (mode.value === 4 && !videoUrl.value) {
      msg.value = '请上传视频文件'
      return
    }

    busy.value = true
    msg.value = ''
    try {
      // App `pages/space/post.vue:646-673`：换行写成 `||rn||`，图片用 `||` 拼接，视频用 `___` 拼接
      const pic = mode.value === 4 ? spaceVideoPic(videoUrl.value, videoPoster.value) : pics.value.join('||')
      const query: Record<string, unknown> = {
        type: mode.value,
        text: text.value.replace(/\r\n/g, '\n').replace(/\n/g, '||rn||'),
        toid: 0,
        pic
      }
      if (onlyMe.value) query.onlyMe = 1
      const res = await api.get<{ code: number; msg?: string }>('/SProSpace/addSpace', query)
      if (res?.code !== 1) {
        msg.value = res?.msg || '没发出去，再试一次。'
        return
      }
      await navigateTo('/me/moments')
    } finally {
      busy.value = false
    }
  }

  return {
    mode,
    text,
    pics,
    videoUrl,
    videoPoster,
    onlyMe,
    busy,
    uploading,
    msg,
    canSubmit,
    submitLabel,
    setMode,
    addImages,
    removePic,
    uploadVideo,
    removeVideo,
    submit
  }
}