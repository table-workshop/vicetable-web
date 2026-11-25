import type { StarComment } from '~/types/starpro'
import type { StarList } from '~/types/starpro'
import { commentToText } from '~/utils/richText'
import { buildCommentSheetActions } from '~/utils/postPermissions'
import { commentUid } from '~/utils/comment'

export const COMMENT_PAGE_SIZE = 10

/**
 * 评论列表：分页、只看楼主、点赞、删除、审核、复制。
 * 对齐 App `pages/forum/info.vue:1736-1831 getCommentsList` 与
 * `pages/components/postCommentItem.vue:596-809` 的操作项。
 */
export function useCommentThread(opts: {
  id: number
  authorUid: ComputedRef<number>
  myUid: ComputedRef<number>
  logged: ComputedRef<boolean>
  purview: ComputedRef<number>
  group: ComputedRef<string>
  initial: { comments: StarComment[]; total: number }
  feedback: ReturnType<typeof useFeedback>
}) {
  const bff = useBff()
  const comments = ref<StarComment[]>(opts.initial.comments)
  const total = ref(opts.initial.total)
  const onlyOwner = ref(false)
  const page = ref(1)
  const loadingMore = ref(false)

  const done = computed(() => comments.value.length >= total.value)
  const moreLabel = computed(() => (loadingMore.value ? '等' : '更多评论'))

  async function load(reset = false) {
    if (loadingMore.value) return
    loadingMore.value = true
    try {
      // 只有「只看楼主」才把 uid 塞进 searchParams：后端把 uid 当作者过滤，误传 0 会清空列表
      const params: Record<string, unknown> = { forumid: opts.id }
      if (onlyOwner.value && opts.authorUid.value) params.uid = opts.authorUid.value
      const next = reset ? 1 : page.value + 1
      const res = await bff.get<StarList<StarComment>>('/SProForum/postCommentList', {
        searchParams: JSON.stringify(params),
        limit: COMMENT_PAGE_SIZE,
        page: next
      })
      const rows = res?.code === 1 ? res.data ?? [] : []
      comments.value = reset ? rows : comments.value.concat(rows)
      total.value = res?.total ?? comments.value.length
      page.value = next
    } finally {
      loadingMore.value = false
    }
  }

  async function setOnlyOwner(v: boolean) {
    if (onlyOwner.value === v) return
    onlyOwner.value = v
    await load(true)
  }

  /** 发完评论后由页面调用：列表从第一页重新取 */
  async function reload() {
    await load(true)
  }

  const sheetFor = ref<number | null>(null)

  function sheetActions(c: StarComment) {
    return buildCommentSheetActions({
      group: opts.group.value,
      purview: opts.purview.value,
      isOwnComment: commentUid(c) === opts.myUid.value && opts.myUid.value > 0,
      isLoggedIn: opts.logged.value,
      commentStatus: Number(c.status || 0),
      canCopy: !!commentToText(c.text || '')
    })
  }

  async function like(c: StarComment) {
    if (!opts.logged.value) {
      await navigateTo('/login')
      return
    }
    if (Number(c.isLikes || 0) === 1) {
      opts.feedback.note.value = '你已经点赞过了'
      return
    }
    c.isLikes = 1
    const res = await bff.post<{ code: number; msg?: string }>('/SProForum/postCommentLike', {
      id: c.id
    })
    if (res?.code === 1) c.likes = Number(c.likes || 0) + 1
    else c.isLikes = 0
    opts.feedback.note.value = res?.msg || ''
  }

  async function remove(c: StarComment) {
    sheetFor.value = null
    await opts.feedback.run(async () => {
      const res = await bff.get<{ code: number; msg?: string }>('/SProForum/postCommentDelete', {
        id: c.id
      })
      opts.feedback.note.value = res?.msg || ''
      if (res?.code === 1) await load(true)
    }, '确定要删除该评论吗')
  }

  async function review(c: StarComment) {
    sheetFor.value = null
    await opts.feedback.run(async () => {
      const res = await bff.get<{ code: number; msg?: string }>('/SProForum/postCommentReview', {
        id: c.id,
        postid: opts.id
      })
      opts.feedback.note.value = res?.msg || ''
      if (res?.code === 1) await load(true)
    }, '确定要通过审核吗？')
  }

  async function copy(c: StarComment) {
    sheetFor.value = null
    if (!import.meta.client) return
    try {
      await navigator.clipboard.writeText(commentToText(c.text || ''))
      opts.feedback.note.value = '复制成功'
    } catch {
      opts.feedback.note.value = '复制没成功'
    }
  }

  return {
    comments,
    total,
    onlyOwner,
    loadingMore,
    done,
    moreLabel,
    sheetFor,
    load,
    reload,
    setOnlyOwner,
    sheetActions,
    like,
    remove,
    review,
    copy
  }
}
