import { blockHtml, countEditorImages, countEditorVideos, escapeAttr } from '~/utils/postEditor'

type MediaOptions = {
  maxImages: () => number
  serialize: () => string
  insertHtml: (html: string) => void
  setNote: (text: string) => void
  closePanel: () => void
}

/** 发帖编辑器的媒体面板：上传、外链、协议块插入。 */
export function useEditorMedia(options: MediaOptions) {
  const media = useMediaUpload()
  const uploading = ref(false)
  const form = reactive({
    imageText: '',
    videoUrl: '',
    videoPoster: '',
    musicUrl: '',
    musicPoster: '',
    musicName: '',
    musicAuthor: '',
    fileName: '',
    fileUrl: '',
    fileCode: '',
    linkText: '',
    linkUrl: ''
  })

  function addImageTag(url: string) {
    options.insertHtml(`<p><img src="${escapeAttr(url)}" alt="" /></p>`)
  }

  async function uploadImages(files: File[]) {
    if (!files.length || uploading.value) return
    const room = options.maxImages() - countEditorImages(options.serialize())
    if (room <= 0) {
      options.setNote(`最多 ${options.maxImages()} 张图`)
      return
    }
    uploading.value = true
    options.setNote('')
    try {
      for (const file of files.slice(0, room)) {
        if (!file.type.startsWith('image/')) {
          options.setNote('只收图片')
          continue
        }
        const out = await media.upload(file, 'post', { errorText: '文件没传上去，换个小一点的试试' })
        if (out.error) {
          options.setNote(out.error)
          continue
        }
        addImageTag(out.url)
      }
      if (files.length > room) options.setNote(`最多 ${options.maxImages()} 张图`)
    } finally {
      uploading.value = false
    }
  }

  function onImages(ev: Event) {
    const input = ev.target as HTMLInputElement
    const files = Array.from(input.files || [])
    input.value = ''
    void uploadImages(files)
  }

  async function onVideoFile(ev: Event) {
    const input = ev.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file || uploading.value) return
    if (countEditorVideos(options.serialize()) >= 1) {
      options.setNote('一帖只能放一条视频')
      return
    }
    uploading.value = true
    options.setNote('视频上传中…')
    try {
      const out = await media.upload(file, 'post_video', { waitVideo: true, onProgress: options.setNote })
      if (out.error) {
        options.setNote(out.error)
        return
      }
      form.videoUrl = out.url
      form.videoPoster = out.poster
      options.setNote(out.poster ? '' : '视频传好了，请再上传封面或填写封面链接')
    } finally {
      uploading.value = false
    }
  }

  async function onVideoPoster(ev: Event) {
    const input = ev.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file || uploading.value) return
    uploading.value = true
    options.setNote('封面上传中…')
    try {
      const out = await media.upload(file, 'post_video')
      if (out.error) {
        options.setNote(out.error)
        return
      }
      form.videoPoster = out.url
      options.setNote('')
    } finally {
      uploading.value = false
    }
  }

  async function onMusicFile(ev: Event) {
    const input = ev.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file || uploading.value) return
    uploading.value = true
    options.setNote('音乐上传中…')
    try {
      const out = await media.upload(file, 'post_music')
      if (out.error) {
        options.setNote(out.error)
        return
      }
      form.musicUrl = out.url
      if (!form.musicName) form.musicName = file.name.replace(/\.[^.]+$/, '')
      options.setNote('音乐传好了，补充封面和作者后点「插入音乐」')
    } finally {
      uploading.value = false
    }
  }

  async function onMusicPoster(ev: Event) {
    const input = ev.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file || uploading.value) return
    uploading.value = true
    options.setNote('封面上传中…')
    try {
      const out = await media.upload(file, 'post_music')
      if (out.error) {
        options.setNote(out.error)
        return
      }
      form.musicPoster = out.url
      options.setNote('')
    } finally {
      uploading.value = false
    }
  }

  async function onFile(ev: Event) {
    const input = ev.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file || uploading.value) return
    uploading.value = true
    options.setNote('附件上传中…')
    try {
      const out = await media.upload(file, 'post_attachment')
      if (out.error) {
        options.setNote(out.error)
        return
      }
      form.fileUrl = out.url
      if (!form.fileName) form.fileName = file.name
      options.setNote('附件传好了，补充提取码后点「插入附件」')
    } finally {
      uploading.value = false
    }
  }

  function insertVideo() {
    const src = form.videoUrl.trim()
    const poster = form.videoPoster.trim()
    if (!/^(https?:)?\/\//i.test(src)) {
      options.setNote('视频要填 http(s) 链接')
      return
    }
    if (!poster) {
      options.setNote('视频需要一张封面，请上传或填写封面链接')
      return
    }
    if (!/^(https?:)?\/\//i.test(poster)) {
      options.setNote('封面要填 http(s) 链接')
      return
    }
    if (countEditorVideos(options.serialize()) >= 1) {
      options.setNote('一帖只能放一条视频')
      return
    }
    options.insertHtml(
      `<p><img src="${escapeAttr(poster)}" alt="src=${escapeAttr(src)}|poster=${escapeAttr(poster)}|type=video" /></p>`
    )
    form.videoUrl = ''
    form.videoPoster = ''
    options.closePanel()
  }

  function insertMusic() {
    const url = form.musicUrl.trim()
    if (!/^(https?:)?\/\//i.test(url)) {
      options.setNote('音乐链接要填 http(s) 地址')
      return
    }
    const body = `[music]\n封面：${form.musicPoster.trim()}\n音乐链接：${url}\n名称：${form.musicName.trim() || '音频'}\n作者：${form.musicAuthor.trim()}\n[/music]`
    options.insertHtml(blockHtml(body))
    form.musicUrl = ''
    form.musicPoster = ''
    form.musicName = ''
    form.musicAuthor = ''
    options.closePanel()
  }

  function insertFile() {
    const url = form.fileUrl.trim()
    if (!/^(https?:)?\/\//i.test(url)) {
      options.setNote('附件链接要填 http(s) 地址')
      return
    }
    const body = `[file]\n名称：${form.fileName.trim() || '附件'}\n附件链接：${url}\n提取码：${form.fileCode.trim() || '无'}\n[/file]`
    options.insertHtml(blockHtml(body))
    form.fileName = ''
    form.fileUrl = ''
    form.fileCode = ''
    options.closePanel()
  }

  function insertLink() {
    const url = form.linkUrl.trim()
    if (!/^(https?:)?\/\//i.test(url) && !/^\//.test(url)) {
      options.setNote('链接要填 http(s) 地址或站内路径')
      return
    }
    const text = form.linkText.trim() || url
    options.insertHtml(blockHtml(`[link]\n文本：${text}\n链接：${url}\n[/link]`))
    form.linkText = ''
    form.linkUrl = ''
    options.closePanel()
  }

  function insertExternalImages() {
    const urls = form.imageText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
    const valid = urls.filter((url) => /^(https?:)?\/\//i.test(url))
    if (!valid.length) {
      options.setNote('每行填一个 http(s) 图片链接')
      return
    }
    const room = options.maxImages() - countEditorImages(options.serialize())
    if (room <= 0) {
      options.setNote(`最多 ${options.maxImages()} 张图`)
      return
    }
    for (const url of valid.slice(0, room)) addImageTag(url)
    form.imageText = ''
    options.closePanel()
  }

  return {
    form,
    uploading,
    uploadImages,
    onImages,
    onVideoFile,
    onVideoPoster,
    onMusicFile,
    onMusicPoster,
    onFile,
    insertVideo,
    insertMusic,
    insertFile,
    insertLink,
    insertExternalImages
  }
}
