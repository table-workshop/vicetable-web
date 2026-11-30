import type { StarComment, StarList } from '~/types/starpro'
import { commentToText } from '~/utils/richText'
import { buildCommentSheetActions } from '~/utils/postPermissions'
import { copyText } from '~/utils/clipboard'
import { commentUid } from '~/utils/comment'

const COMMENT_PAGE_SIZE = 10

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
  names: ComputedRef<Record<string, string>>
}) {
  const bff = useBff()
  const comments = ref<StarComment[]>(opts.initial.comments)
  const total = ref(opts.initial.total)
  const onlyOwner = ref(false)
  const page = ref(1)
  const loadingMore = ref(false)
  /** 上游不保证返 total，分页到底与否只看「这一页有没有满」 */
  const hasMore = ref(opts.initial.comments.length >= COMMENT_PAGE_SIZE)
  /** 取数代次：reset/翻页互相打断时，只有最后一次请求能写列表 */
  let seq = 0
  /** 正在点赞的评论 id：同一条只允许一个在途请求 */
  const liking = new Set<number>()

  const done = computed(() => !hasMore.value)
  const moreLabel = computed(() => (loadingMore.value ? '等' : '更多评论'))

  async function load(reset = false) {
    // 「只看楼主」与「重取第一页」必须能打断进行中的翻页，否则切了页签列表一动不动
    if (loadingMore.value && !reset) return
    // 代次：打断旧请求后，旧响应回来也不再往列表里拼结果
    const mine = ++seq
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
      if (mine !== seq) return
      // 失败时保留原列表：一次超时不该把已经看到的评论清空
      if (res?.code !== 1) return
      const rows = res.data ?? []
      comments.value = reset ? rows : comments.value.concat(rows)
      hasMore.value = rows.length >= COMMENT_PAGE_SIZE
      total.value = res.total ?? comments.value.length
      page.value = next
    } finally {
      if (mine === seq) loadingMore.value = false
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

  function sheetActions(c: StarComment) {
    const isOwn = commentUid(c) === opts.myUid.value && opts.myUid.value > 0
    return buildCommentSheetActions({
      group: opts.group.value,
      purview: opts.purview.value,
      // App `utils/commentReport.js:15 canReportCommentItem`：只挡自己的评论，不看登录态
      canReport: !isOwn,
      isOwnComment: isOwn,
      isLoggedIn: opts.logged.value,
      commentStatus: Number(c.status || 0),
      canCopy: !!commentToText(c.text || '', opts.names.value)
    })
  }

  async function like(c: StarComment) {
    if (!opts.logged.value) {
      await navigateTo('/login?from=' + encodeURIComponent('/post/' + opts.id))
      return
    }
    if (Number(c.isLikes || 0) === 1) {
      opts.feedback.note.value = '你已经点赞过了'
      return
    }
    // 同一条评论连点：第一次还没回来就把第二次吞掉，否则第二次失败会把 isLikes 回滚成 0
    if (liking.has(Number(c.id))) return
    liking.add(Number(c.id))
    c.isLikes = 1
    try {
      const res = await bff.post<{ code: number; msg?: string }>('/SProForum/postCommentLike', {
        id: c.id
      })
      if (res?.code === 1) {
        c.likes = Number(c.likes || 0) + 1
        opts.feedback.note.value = '点了个赞'
        return
      }
      c.isLikes = 0
      opts.feedback.note.value = res?.msg || '点赞没成功'
    } finally {
      liking.delete(Number(c.id))
    }
  }

  async function remove(c: StarComment) {
    await opts.feedback.run(async () => {
      const res = await bff.get<{ code: number; msg?: string }>('/SProForum/postCommentDelete', {
        id: c.id
      })
      opts.feedback.note.value = res?.code === 1 ? '评论删掉了' : res?.msg || '删除没成功'
      if (res?.code === 1) await load(true)
    }, '确定要删除该评论吗')
  }

  async function review(c: StarComment) {
    await opts.feedback.run(async () => {
      const res = await bff.get<{ code: number; msg?: string }>('/SProForum/postCommentReview', {
        id: c.id,
        postid: opts.id
      })
      opts.feedback.note.value = res?.code === 1 ? '审核通过了' : res?.msg || '审核没成功'
      if (res?.code === 1) await load(true)
    }, '确定要通过审核吗？')
  }

  async function copy(c: StarComment) {
    const ok = await copyText(commentToText(c.text || '', opts.names.value))
    opts.feedback.note.value = ok ? '复制成功' : '复制没成功'
  }

  return {
    comments,
    total,
    onlyOwner,
    loadingMore,
    done,
    moreLabel,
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
