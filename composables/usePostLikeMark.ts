import type { StarPost } from '~/types/starpro'
import { formatNumber } from '~/utils/formatApp'

/**
 * 点赞与收藏。
 * 对齐 App `pages/forum/info.vue:1846-1918 toLike` / `1919-1968 toMark`：
 * 点赞是「加一次」语义（已赞直接提示，不重复请求）；收藏是 toggle（带 type）。
 */
export function usePostLikeMark(opts: {
  id: number
  post: Ref<StarPost | null>
  logged: ComputedRef<boolean>
  busy: Ref<boolean>
  note: Ref<string>
}) {
  const bff = useBff()
  const liked = ref(false)
  const marked = ref(false)
  const likes = ref(0)
  const marksNum = ref(0)

  watch(
    opts.post,
    (p) => {
      liked.value = Number(p?.isLikes || 0) === 1
      marked.value = Number(p?.isMark || 0) === 1
      likes.value = Number(p?.likes || 0)
      marksNum.value = Number(p?.marksNum || 0)
    },
    { immediate: true }
  )

  async function toggleLike() {
    if (!opts.logged.value) {
      await navigateTo('/login')
      return
    }
    if (opts.busy.value) return
    if (liked.value) {
      opts.note.value = '你已经点赞过了'
      return
    }
    opts.busy.value = true
    opts.note.value = ''
    liked.value = true
    try {
      const res = await bff.post<{ code: number; msg?: string }>('/SProForum/postLikes', { id: opts.id })
      if (res?.code === 1) {
        likes.value += 1
        opts.note.value = '点了个赞'
      } else {
        liked.value = false
        opts.note.value = res?.msg || '点赞没成功'
      }
    } finally {
      opts.busy.value = false
    }
  }

  async function toggleMark() {
    if (!opts.logged.value) {
      await navigateTo('/login')
      return
    }
    if (opts.busy.value) return
    opts.busy.value = true
    opts.note.value = ''
    const next = marked.value ? 0 : 1
    try {
      const res = await bff.post<{ code: number; msg?: string; marksNum?: number }>(
        '/SProForum/postMark',
        { id: opts.id, type: next }
      )
      if (res?.code === 1) {
        marked.value = next === 1
        marksNum.value = Number(res.marksNum ?? marksNum.value)
        opts.note.value = next === 1 ? '收藏好了' : '取消收藏了'
      } else {
        opts.note.value = res?.msg || '收藏没成功'
      }
    } finally {
      opts.busy.value = false
    }
  }

  const likeCount = computed(() => (likes.value > 0 ? `赞 ${formatNumber(likes.value)}` : '赞'))
  const markCount = computed(() => (marksNum.value > 0 ? `收藏 ${formatNumber(marksNum.value)}` : '收藏'))

  return { liked, marked, likes, marksNum, likeCount, markCount, toggleLike, toggleMark }
}
