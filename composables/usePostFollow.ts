import type { StarPost } from '~/types/starpro'

/** 关注作者（App `pages/forum/info.vue` 作者行的关注按钮；接口 `SProUsers/follow{touid,type}`） */
export function usePostFollow(opts: {
  /** 帖子 id，只为登录跳转带上 ?from= */
  id: number
  post: ComputedRef<StarPost | null>
  logged: ComputedRef<boolean>
  busy: Ref<boolean>
  note: Ref<string>
}) {
  const bff = useBff()
  const followed = ref(false)

  watch(
    opts.post,
    (p) => {
      followed.value = Number(p?.isFollow || 0) === 1
    },
    { immediate: true }
  )

  const followLabel = computed(() => (followed.value ? '已关注' : '关注'))

  async function toggleFollow() {
    if (!opts.logged.value) {
      await navigateTo('/login?from=' + encodeURIComponent('/post/' + opts.id))
      return
    }
    // 作者 uid 丢了就不能拿 0 去关注（上游会把 0 当成某个真实用户）：
    // 直接说清楚取不到作者，而不是发一个必然错位的请求。
    const touid = Number(opts.post.value?.userJson?.uid || 0)
    if (!touid) {
      opts.note.value = '没取到作者，刷新一下再试'
      return
    }
    if (opts.busy.value) return
    opts.busy.value = true
    try {
      const next = followed.value ? 0 : 1
      const res = await bff.get<{ code: number; msg?: string }>('/SProUsers/follow', {
        touid,
        type: next
      })
      if (res?.code !== 1) {
        opts.note.value = res?.msg || '关注没成功'
        return
      }
      followed.value = next === 1
      opts.note.value = next === 1 ? '关注上了' : '取消关注了'
    } finally {
      opts.busy.value = false
    }
  }

  return { followed, followLabel, toggleFollow }
}
