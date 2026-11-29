import type { StarSpace } from '~/types/starpro'
import { parseSpaceVideoPic, spaceVideoPic } from '~/utils/spaceMedia'

/**
 * 0 图文、1 文章分享、2 转发、3 动态评论、4 视频、5 商品分享、6 论坛帖子分享；
 * 与 App `pages/space/post.vue` 的 `type` 一致。
 */
export type SpaceMode = 0 | 1 | 2 | 3 | 4 | 5 | 6

export type SpaceComposerInit = {
  mode?: SpaceMode
  editId?: number
  forwardId?: number
}

type ArticleCard = {
  id: number
  title: string
  text: string
  cover: string
}

type ShopCard = {
  id: number
  title: string
  cover: string
  price: number
  num: number
}

type PostCard = {
  id: number
  title: string
}

type CommentParent = {
  name: string
  text: string
}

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
const DEFAULT_FORWARD_TEXT = '转发了动态'

type SpaceInfoResponse = {
  code?: number
  msg?: string
  data?: StarSpace
}

/** App `getSpaceInfo()` 的读回顺序：先把 `/r/n` 还原，再还原 `||rn||` */
function decodeSpaceText(raw: unknown): string {
  return String(raw ?? '').replace(/\/r\/n/g, '\n').replace(/\|\|rn\|\|/g, '\n')
}

/**
 * 发布/编辑/转发动态的取数、上传与提交流程。
 * 页面只负责表单呈现；协议的换行编码、图片 `||` 拼接与视频 `___` 拼接都收在这里。
 */
export function useSpaceComposer(init: SpaceComposerInit = {}) {
  const api = useBff()
  const uploader = useImageUpload()

  const mode = ref<SpaceMode>(init.mode ?? 0)
  const editingId = ref(Number(init.editId || 0))
  const forwardingId = ref(Number(init.forwardId || 0))
  const toid = ref(0)
  const forwardAuthor = ref('')
  const forwardText = ref('')
  const text = ref('')
  const pics = ref<string[]>([])
  const videoUrl = ref('')
  const videoPoster = ref('')
  const onlyMe = ref(false)
  const busy = ref(false)
  const uploading = ref(false)
  const loaded = ref(false)
  const unsupported = ref(false)
  const msg = ref('')
  /** 编辑非图文/视频动态时原样带回去的 `pic`，避免保存时把分享卡片或评论配图清空 */
  const originalPic = ref('')
  const articleCard = ref<ArticleCard | null>(null)
  const shopCard = ref<ShopCard | null>(null)
  const postCard = ref<PostCard | null>(null)
  const commentParent = ref<CommentParent | null>(null)

  const editing = computed(() => editingId.value > 0)
  const forwarding = computed(() => !editing.value && forwardingId.value > 0)
  const pageTitle = computed(() => {
    if (editing.value) return '编辑动态'
    if (forwarding.value) return '转发动态'
    return mode.value === 4 ? '发布视频动态' : '发布新动态'
  })

  const TYPE_LABELS: Record<SpaceMode, string> = {
    0: '图文动态',
    1: '文章分享',
    2: '转发动态',
    3: '动态评论',
    4: '视频动态',
    5: '商品分享',
    6: '论坛帖子分享'
  }
  const typeLabel = computed(() => TYPE_LABELS[mode.value])
  const typeNote = computed(() => {
    if (!editing.value) return ''
    if (mode.value === 1) return '只改动态正文，原文章不会被改动'
    if (mode.value === 3) return '这条是动态评论，只改评论正文'
    if (mode.value === 5) return '只改动态正文，商品卡片和库存不会被改动'
    if (mode.value === 6) return '只改动态正文，原论坛帖子不会被改动'
    return ''
  })

  /** App `addSpace:613`：正文必填；视频动态额外要求视频；转发允许只写默认文案 */
  const canSubmit = computed(() => {
    if (unsupported.value) return false
    if (mode.value === 2) return Boolean(toid.value)
    if (!text.value.trim()) return false
    return mode.value !== 4 || Boolean(videoUrl.value)
  })
  const submitLabel = computed(() => {
    if (busy.value) return editing.value ? '保存中' : forwarding.value ? '转发中' : '发送中'
    if (editing.value) return '保存'
    if (forwarding.value) return '转发'
    return mode.value === 4 ? '发布视频' : '发布'
  })

  function setMode(next: SpaceMode) {
    if (editing.value || forwarding.value || mode.value === next) return
    mode.value = next
    msg.value = ''
  }

  function applySpace(data: StarSpace) {
    const kind = Number(data.type)
    editingId.value = Number(data.id || editingId.value)
    onlyMe.value = Number(data.onlyMe) === 1
    text.value = decodeSpaceText(data.text)
    toid.value = Number(data.toid || 0)
    originalPic.value = String(data.pic || '')
    articleCard.value = null
    shopCard.value = null
    postCard.value = null
    commentParent.value = null

    if (kind < 0 || kind > 6) {
      unsupported.value = true
      msg.value = '这种动态暂不支持在网页端编辑'
      return
    }
    mode.value = kind as SpaceMode

    if (kind === 0) {
      pics.value = String(data.pic || '').split('||').filter(Boolean)
      return
    }
    if (kind === 4) {
      const video = parseSpaceVideoPic(data.pic)
      videoUrl.value = video.url
      videoPoster.value = video.poster
      return
    }
    if (kind === 1) {
      const card = data.contentJson
      articleCard.value = {
        id: Number(card?.cid || 0),
        title: card?.title || (card ? '' : '文章不存在'),
        text: card?.text || '',
        cover: card?.images?.[0] || ''
      }
      return
    }
    if (kind === 3) {
      const parent = data.parentJson
      if (typeof parent === 'string') {
        commentParent.value = { name: '', text: decodeSpaceText(parent) }
      } else if (parent) {
        commentParent.value = {
          name: parent.username || '',
          text: decodeSpaceText(parent.text || '')
        }
      }
      return
    }
    if (kind === 5) {
      const card = data.shopJson
      shopCard.value = {
        id: Number(card?.id || 0),
        title: card?.title || (card ? '' : '商品不存在'),
        cover: card?.imgurl || '',
        price: Number(card?.price || 0),
        num: Number(card?.num || 0)
      }
      return
    }
    // kind === 6：论坛帖子分享
    const card = data.postJson
    postCard.value = {
      id: Number(card?.id || 0),
      title: card?.title || (card ? '' : '帖子不存在')
    }
  }

  async function loadForwardCard(id: number) {
    if (!id) {
      unsupported.value = true
      msg.value = '被转发的动态不存在'
      return
    }
    const res = await api.get<SpaceInfoResponse>('/SProSpace/spaceInfo', { id })
    if (res?.code !== 1 || !res.data) {
      unsupported.value = true
      msg.value = res?.msg || '被转发的动态没取回来'
      return
    }
    toid.value = Number(res.data.id || id)
    forwardAuthor.value = res.data.userJson?.name || '用户已注销'
    forwardText.value = decodeSpaceText(res.data.text)
  }

  /**
   * 编辑 `?postType=edit&id=` 与转发 `?type=2&id=` 的取数。
   * 普通发帖没有远端草稿，`loaded` 直接置真。
   */
  async function load() {
    if (loaded.value) return
    if (editing.value) {
      const res = await api.get<SpaceInfoResponse>('/SProSpace/spaceInfo', { id: editingId.value })
      if (res?.code !== 1 || !res.data) {
        unsupported.value = true
        msg.value = res?.msg || '这条动态没取回来'
        loaded.value = true
        return
      }
      applySpace(res.data)
      if (mode.value === 2) await loadForwardCard(toid.value)
    } else if (forwarding.value) {
      mode.value = 2
      await loadForwardCard(forwardingId.value)
    }
    loaded.value = true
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
    let body = text.value
    if (mode.value === 2 && !body) body = DEFAULT_FORWARD_TEXT
    if (!body) {
      msg.value = '请输入动态内容'
      return
    }
    if (mode.value === 4 && !videoUrl.value) {
      msg.value = '请上传视频文件'
      return
    }
    if (mode.value === 2 && !toid.value) {
      msg.value = '被转发的动态不存在'
      return
    }

    busy.value = true
    msg.value = ''
    try {
      // App `pages/space/post.vue:646-673`：换行写成 `||rn||`，图片用 `||` 拼接，视频用 `___` 拼接。
      // 分享/评论类动态没有媒体编辑区，提交时原样带回 `pic`，只改正文。
      let pic = originalPic.value
      if (mode.value === 4) pic = spaceVideoPic(videoUrl.value, videoPoster.value)
      else if (mode.value === 0) pic = pics.value.join('||')
      const keepsTarget = mode.value === 1 || mode.value === 2 || mode.value === 3 || mode.value === 5 || mode.value === 6
      const query: Record<string, unknown> = {
        type: mode.value,
        text: body.replace(/\r\n/g, '\n').replace(/\n/g, '||rn||'),
        toid: keepsTarget ? toid.value : 0,
        pic
      }
      // 上游 editSpace 不接受显式 `type=6`（会回「参数不正确」），省略后按原记录类型保存。
      if (editing.value && mode.value === 6) delete query.type
      // 编辑时显式写 0：App 的 removeObjectEmptyKey 会丢掉 false，导致关不掉「仅自己可见」
      if (onlyMe.value || editing.value) query.onlyMe = onlyMe.value ? 1 : 0

      const endpoint = editing.value ? '/SProSpace/editSpace' : '/SProSpace/addSpace'
      if (editing.value) query.id = editingId.value
      const res = await api.get<{ code: number; msg?: string }>(endpoint, query)
      if (res?.code !== 1) {
        msg.value = res?.msg || (editing.value ? '没保存上，再试一次。' : '没发出去，再试一次。')
        return
      }
      if (editing.value) {
        await navigateTo(`/space/${editingId.value}`)
        return
      }
      await navigateTo(forwarding.value ? `/space/${toid.value}` : '/me/moments')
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
    loaded,
    unsupported,
    editing,
    forwarding,
    pageTitle,
    typeLabel,
    typeNote,
    articleCard,
    shopCard,
    postCard,
    commentParent,
    forwardAuthor,
    forwardText,
    msg,
    canSubmit,
    submitLabel,
    setMode,
    load,
    addImages,
    removePic,
    uploadVideo,
    removeVideo,
    submit
  }
}