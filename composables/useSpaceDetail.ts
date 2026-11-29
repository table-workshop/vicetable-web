import type { StarSpace } from '~/types/starpro'

/**
 * 动态详情（App `pages/space/info.vue`）。
 * 「评论」在本站是另一条动态（type=3、toid 指向本条），「转发」是 type=2；
 * 两者都从 `SProSpace/spaceList` 取，不是论坛评论接口。
 */
export async function useSpaceDetail(id: number) {
  const auth = useAuth()
  const bff = useBff()
  const feedback = useFeedback()

  const uid = computed(() => Number(auth.user?.uid || 0))
  const logged = computed(() => Boolean(auth.logged && uid.value > 0))
  /** App `info.vue` 的权限分支：站长/编辑能封禁与删除任何一条，本人只能删自己的 */
  const groupKey = computed(() => String(auth.user?.groupKey || ''))
  const isAdmin = computed(() => groupKey.value === 'administrator' || groupKey.value === 'editor')

  // SSR 里必须 await：不 await 时 data 还是 null，页面会在渲染前就抛 404
  const { data, error, refresh } = await useAsyncData('space-' + id, async () => {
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

  const isSelf = computed(() => {
    const own = Number(space.value?.userJson?.uid || space.value?.uid || 0)
    return uid.value > 0 && own === uid.value
  })

  const sending = ref(false)

  /**
   * 发一条挂在当前动态下的内容。App `pages/space/post.vue:590 addSpace`
   * 统一走 `SProSpace/addSpace{type,text,toid}`：type 3 是评论、type 2 是转发。
   * 回复某条评论时 `toid` 换成那条评论的 id（App `space/reply.vue:231-233` `toid:that.id`）。
   * App 发送前把换行写成 `||rn||`，读取侧再还原，这里保持一致。
   */
  async function send(type: 2 | 3, raw: string, toid = id) {
    const text = raw.trim()
    if (!logged.value) {
      await navigateTo('/login?from=' + encodeURIComponent(`/space/${id}`))
      return false
    }
    if (!text || sending.value) return false
    sending.value = true
    try {
      // App `post.vue:670-677` 用的是 GET（参数走 query），这里保持一致
      const res = await bff.get<{ code: number; msg?: string }>('/SProSpace/addSpace', {
        type,
        text: text.replace(/\r?\n/g, '||rn||'),
        toid
      })
      if (res?.code !== 1) {
        feedback.note.value = res?.msg || (type === 2 ? '转发没发出去' : '回复没发出去')
        return false
      }
      feedback.note.value = type === 2 ? '转发成功' : '回复成功'
      await Promise.all([refresh(), type === 2 ? forwards.reload() : replies.reload()])
      return true
    } finally {
      sending.value = false
    }
  }

  const reply = (raw: string, toid?: number) => send(3, raw, toid)
  const forward = (raw: string) => send(2, raw)

  /** 回复与转发都是动态，点赞走同一个 `SProSpace/spaceLikes{id}` */
  async function likeItem(target: StarSpace) {
    if (!logged.value) {
      await navigateTo('/login?from=' + encodeURIComponent(`/space/${id}`))
      return
    }
    const res = await bff.post<{ code: number; msg?: string }>('/SProSpace/spaceLikes', { id: target.id })
    if (res?.code !== 1) {
      feedback.note.value = res?.msg || '点赞没成功'
      return
    }
    const liked = Number(target.isLikes) === 1
    target.isLikes = liked ? 0 : 1
    target.likes = Math.max(0, Number(target.likes || 0) + (liked ? -1 : 1))
  }

  /** 删除：App `info.vue:1344 toDelete` 走 `SProSpace/spaceDelete{id}`，成功后回上一页 */
  async function remove() {
    if (!import.meta.client || !window.confirm('确定要删除该动态吗')) return
    const res = await bff.get<{ code: number; msg?: string }>('/SProSpace/spaceDelete', { id })
    if (res?.code !== 1) {
      feedback.note.value = res?.msg || '删除没成功'
      return
    }
    feedback.note.value = res?.msg || '删掉了'
    await navigateTo('/me/moments')
  }

  /**
   * 删一条评论或转发：App `spaceCommentItem.vue:476 toDelete(id)` 同样打 `spaceDelete{id}`，
   * 只是删完不跳页，而是让父组件刷新列表（`coDel`）。
   */
  async function removeItem(target: StarSpace) {
    if (!import.meta.client || !window.confirm('确定要删除该动态吗')) return
    const res = await bff.get<{ code: number; msg?: string }>('/SProSpace/spaceDelete', { id: target.id })
    if (res?.code !== 1) {
      feedback.note.value = res?.msg || '删除没成功'
      return
    }
    feedback.note.value = res?.msg || '删掉了'
    const list = Number(target.type) === 2 ? forwards : replies
    list.drop((row) => row.id === target.id)
  }

  return {
    space,
    replies,
    forwards,
    like,
    liking,
    reply,
    forward,
    likeItem,
    remove,
    removeItem,
    isSelf,
    isAdmin,
    sending,
    myUid: uid,
    groupKey
  }
}