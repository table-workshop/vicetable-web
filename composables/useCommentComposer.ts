import { useImageUpload } from '~/composables/useImageUpload'
import type { StarComment } from '~/types/starpro'
import { OWO_GROUPS, owoItems, type OwoItem } from '~/utils/owo'

/** 纯文字评论的最少字数（App `pages/forum/info.vue:1075-1085` 同款） */
const MIN_TEXT_LENGTH = 4

export interface MentionUser {
  uid: number
  name: string
  avatar: string
}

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
  const panel = ref<'none' | 'emoji' | 'pic'>('none')

  const emojiGroup = ref<string>(OWO_GROUPS[0]?.key || 'paopao')
  const emojiList = computed<OwoItem[]>(() => owoItems(emojiGroup.value))
  const sendLabel = computed(() => (addingComment.value ? '发' : '发送'))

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

  /* —— @ 提及：App 的选人面板取「最近聊天 + 搜索」，网页端没有聊天入口，只做搜索 —— */
  const mentionOpen = ref(false)
  const mentionKey = ref('')
  const mentionList = ref<MentionUser[]>([])
  const mentionLoading = ref(false)

  /** 连续敲关键词会并发回包：用代次只认最后一次，避免旧结果盖掉新结果 */
  let mentionSeq = 0

  async function searchMentions() {
    const key = mentionKey.value.trim()
    const mine = ++mentionSeq
    if (!key) {
      mentionList.value = []
      mentionLoading.value = false
      return
    }
    mentionLoading.value = true
    try {
      // App utils/mentionPick 走 GET（`getUserList` 的 method 是 get），参数同名字段
      const res = await bff.get<{
        code: number
        data?: { uid: number; name?: string; avatar?: string }[]
      }>('/SProUsers/userList', {
        searchParams: '',
        limit: 20,
        page: 1,
        searchKey: key,
        order: 'created'
      })
      if (mine !== mentionSeq) return
      mentionList.value = (res?.code === 1 ? res.data ?? [] : []).map((u) => ({
        uid: Number(u.uid || 0),
        name: u.name || `用户${u.uid}`,
        avatar: u.avatar || ''
      }))
    } finally {
      if (mine === mentionSeq) mentionLoading.value = false
    }
  }

  /** 剥掉末尾触发用的 @，再补一个空格（App `appendMentionProtocol` 同款） */
  function insertMention(u: MentionUser) {
    // 剥掉末尾触发用的 @，补成 `@[uid] `（App utils/mentionAt.js:69-77 appendMentionProtocol）
    draft.value = draft.value.replace(/@+$/, '') + `@[${u.uid}] `
    mentionOpen.value = false
    mentionKey.value = ''
    mentionList.value = []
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
    mentionKey,
    mentionList,
    mentionLoading,
    sendLabel,
    open,
    close,
    addEmoji,
    searchMentions,
    insertMention,
    pickFiles,
    dropPic,
    send
  }
}
