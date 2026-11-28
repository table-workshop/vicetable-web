import type { StarSpace } from '~/types/starpro'

/**
 * 动态详情（App `pages/space/info.vue`）。
 * 「评论」在本站是另一条动态（type=3、toid 指向本条），「转发」是 type=2；
 * 两者都从 `SProSpace/spaceList` 取，不是论坛评论接口。
 */
export function useSpaceDetail(id: number) {
  const auth = useAuth()
  const bff = useBff()
  const feedback = useFeedback()

  const uid = computed(() => Number(auth.user?.uid || 0))
  const logged = computed(() => Boolean(auth.logged && uid.value > 0))

  const { data, error, refresh } = useAsyncData('space-' + id, async () => {
    const res = await bff.get<{ code: number; msg?: string; data?: StarSpace }>('/SProSpace/spaceInfo', { id })
    // bff 传输失败返回 null：抛出去（useAsyncData 会收进 error），下面再按 502 抛给页面
    if (!res) throw createError({ statusCode: 502, statusMessage: '动态没取回来' })
    return res.code === 1 ? res.data ?? null : null
  }, { watch: [logged, uid] })

  if (error.value) throw createError({ statusCode: 502, statusMessage: '动态没取回来' })
  if (!data.value) throw createError({ statusCode: 404, statusMessage: '动态不存在' })

  const space = computed(() => data.value ?? null)

  const replies = usePagedList<StarSpace>({
    key: () => `${id}|reply|${uid.value}`,
    pageSize: 10,
    fetch: async (page) => {
      const res = await bff.get<{ code: number; msg?: string; data?: StarSpace[] }>('/SProSpace/spaceList', {
        searchParams: JSON.stringify({ toid: id, type: '3' }),
        limit: 10,
        page,
        order: 'created'
      })
      if (res?.code !== 1) return { rows: [], msg: res?.msg || '回复没取回来' }
      return { rows: Array.isArray(res.data) ? res.data : [] }
    }
  })

  const forwards = usePagedList<StarSpace>({
    key: () => `${id}|forward|${uid.value}`,
    pageSize: 10,
    fetch: async (page) => {
      const res = await bff.get<{ code: number; msg?: string; data?: StarSpace[] }>('/SProSpace/spaceList', {
        searchParams: JSON.stringify({ toid: id, type: '2' }),
        limit: 10,
        page,
        order: 'created'
      })
      if (res?.code !== 1) return { rows: [], msg: res?.msg || '转发没取回来' }
      return { rows: Array.isArray(res.data) ? res.data : [] }
    }
  })

  const liking = ref(false)

  async function like() {
    if (!logged.value) {
      await navigateTo('/login?from=' + encodeURIComponent(`/space/${id}`))
      return
    }
    const one = space.value
    if (!one || liking.value) return
    liking.value = true
    try {
      const res = await bff.post<{ code: number; msg?: string }>('/SProSpace/spaceLikes', { id })
      if (res?.code !== 1) {
        feedback.note.value = res?.msg || '点赞没成功'
        return
      }
      const liked = Number(one.isLikes) === 1
      one.isLikes = liked ? 0 : 1
      one.likes = Math.max(0, Number(one.likes || 0) + (liked ? -1 : 1))
    } finally {
      liking.value = false
    }
  }

  const sending = ref(false)

  async function reply(raw: string) {
    const text = raw.trim()
    if (!logged.value) {
      await navigateTo('/login?from=' + encodeURIComponent(`/space/${id}`))
      return false
    }
    if (!text || sending.value) return false
    sending.value = true
    try {
      const res = await bff.post<{ code: number; msg?: string }>('/SProSpace/addSpace', { type: 3, text, toid: id })
      if (res?.code !== 1) {
        feedback.note.value = res?.msg || '回复没发出去'
        return false
      }
      feedback.note.value = '回复成功'
      await Promise.all([refresh(), replies.reload()])
      return true
    } finally {
      sending.value = false
    }
  }

  return { space, replies, forwards, like, liking, reply, sending }
}