import { useImageUpload } from '~/composables/useImageUpload'
import type { StarComment } from '~/types/starpro'
import { OWO_GROUPS, owoItems, type OwoGroupKey, type OwoItem } from '~/utils/owo'
import { appendMentions, cacheMentionNames, type MentionUser } from '~/utils/mention'

/** 纯文字评论的最少字数（App `pages/forum/info.vue:1075-1085` 同款） */
const MIN_TEXT_LENGTH = 4

/**
 * 评论输入框：草稿、回复目标、表情、配图上传、@ 提及、提交。
 * 对齐 App `pages/forum/info.vue:1031-1185 commentsadd / showCommentsAdd`
 * 与 `utils/mentionAt.js:69-77 appendMentionProtocol`。
 */
export function useCommentComposer(opts: {
  id: number
  logged: ComputedRef<boolean>
  feedback: ReturnType<typeof useFeedback>
  onSent: () => Promise<void>
  /** 自己的 uid：拼 @ 时跳过自己（App `buildMentionsText` 同款） */
  meUid: number
}) {
  const bff = useBff()
  const route = useRoute()
  const uploader = useImageUpload()
  const composerOpen = ref(false)
  const draft = ref('')
  const replyTo = ref<StarComment | null>(null)
  const addingComment = ref(false)
  const pics = ref<string[]>([])
  const uploading = ref(false)
  const panel = ref<'none' | 'emoji'>('none')

  const emojiGroup = ref<OwoGroupKey>(OWO_GROUPS[0].key)
  const emojiList = computed<OwoItem[]>(() => owoItems(emojiGroup.value))

  function open(target?: StarComment) {
    if (!opts.logged.value) {
      void navigateTo('/login?from=' + encodeURIComponent('/post/' + opts.id))
      return
    }
    replyTo.value = target ?? null
    composerOpen.value = true
    panel.value = 'none'
  }

  function close() {
    composerOpen.value = false
    panel.value = 'none'
  }

  function addEmoji(e: OwoItem) {
    draft.value += e.code
  }

  /* —— @ 提及：选人（最近聊天 + 搜索）由 MentionPicker 自己做，这里只收结果并拼进草稿 —— */
  const mentionOpen = ref(false)

  /** 剥掉末尾触发用的 @，去重、跳过自己、补空格（App `buildMentionsText` + `appendMentionProtocol`） */
  function insertMentions(users: MentionUser[]) {
    draft.value = appendMentions(draft.value, users, opts.meUid)
    cacheMentionNames(users)
    mentionOpen.value = false
  }

  function toggleMention() {
    mentionOpen.value = !mentionOpen.value
  }

  async function pickFiles(evt: Event) {
    const input = evt.target as HTMLInputElement
    const files = Array.from(input.files || [])
    input.value = ''
    if (!files.length) return
    uploading.value = true
    opts.feedback.note.value = ''
    try {
      for (const f of files) {
        const { url, error } = await uploader.upload(f, 'comment')
        if (url) pics.value.push(url)
        else {
          // 413/415/401：提示一次就停，别让后面的文件继续撞
          opts.feedback.note.value = error || '上传没成功'
          break
        }
      }
    } finally {
      uploading.value = false
    }
  }

  function dropPic(i: number) {
    pics.value.splice(i, 1)
  }

  async function send() {
    if (!opts.logged.value) {
      await navigateTo('/login?from=' + encodeURIComponent(route.fullPath))
      return
    }
    if (addingComment.value) return
    const text = draft.value.trim()
    if (!pics.value.length && text.length < MIN_TEXT_LENGTH) {
      opts.feedback.note.value = `文字评论不少于${MIN_TEXT_LENGTH}字`
      return
    }
    addingComment.value = true
    opts.feedback.note.value = ''
    try {
      const res = await bff.get<{ code: number; msg?: string; data?: { visible?: boolean } }>(
        '/SProForum/postComments',
        {
          postid: opts.id,
          text,
          pic: pics.value.join('||'),
          parent: replyTo.value?.id || 0
        }
      )
      const msg = res?.msg || ''
      // 命中「审核 / 待审」视为进入审核流（App 同款判断）：既不算发成功，也不重置草稿
      const auditFlow = msg.includes('审核') || msg.includes('待审')
      if (res?.code !== 1) {
        opts.feedback.note.value = msg || '评论没发出去，稍后再试'
        return
      }
      opts.feedback.note.value = res?.data?.visible === false || auditFlow ? '发出去了，等审核。' : msg
      close()
      if (!auditFlow) {
        draft.value = ''
        pics.value = []
        replyTo.value = null
        await opts.onSent()
      }
    } finally {
      addingComment.value = false
    }
  }

  return {
    composerOpen,
    draft,
    replyTo,
    addingComment,
    pics,
    uploading,
    panel,
    emojiGroup,
    emojiList,
    mentionOpen,
    open,
    close,
    addEmoji,
    toggleMention,
    insertMentions,
    pickFiles,
    dropPic,
    send
  }
}
