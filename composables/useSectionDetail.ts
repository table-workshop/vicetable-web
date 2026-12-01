import type { StarList, StarPost, StarSectionDetail, StarSectionSigninConfig, StarModerator } from '~/types/starpro'

/** 圈子页的排序页签，对齐 App `pages/forum/home.vue` 的 tab 顺序 */
export const SECTION_ORDERS = [
  { key: 'recommend', label: '精华' },
  { key: 'created', label: '最新' },
  { key: 'replyTime', label: '回复' },
  { key: 'views', label: '最热' },
  { key: 'likes', label: '获赞' }
] as const

const PAGE_SIZE = 10

/**
 * 圈子详情页的取数与动作。视图在 pages/section/[id].vue。
 * 登录态走 useAuth()：vt_token 是 httpOnly，useCookie 在浏览器里读不到。
 */
export async function useSectionDetail(sectionId: number) {
  const bff = useBff()
  const auth = useAuth()
  const route = useRoute()

  const id = sectionId
  // 只判登录态（真 token 在 httpOnly cookie 里，前端读不到也传不了）
  const canAct = computed(() => Boolean(auth.logged))
  const uid = computed(() => (auth.user?.uid ? String(auth.user.uid) : ''))

  const tab = ref(1)
  const busy = ref(false)
  const note = ref('')
  const page = ref(1)

  // 与 App pages/forum/home.vue:1141-1148 同款：精华 tab 传 isrecommend:1，
  // 同时 order 回落成 created（后端的 order=recommend 拿不到数据）。
  function searchFor(key: string) {
    if (key === 'recommend') return { section: id, status: '1', isTop: '0', isrecommend: 1 }
    return { section: id, status: '1', isTop: '0', order: key }
  }
  function orderFor(key: string) {
    return key === 'recommend' ? 'created' : key
  }
  const order = computed(() => SECTION_ORDERS[tab.value].key)

  // 两个 useAsyncData 必须都在同一个同步段里发起：一旦先 await 一个，
  // 后续再调 useAsyncData 就拿不到 Nuxt 实例（会报 "A composable that requires access
  // to the Nuxt instance was called outside of a plugin…"）。
  const main = useAsyncData('section-' + id, async () => {
    const [info, posts, signin] = await Promise.all([
      bff.get<{ code: number; data?: StarSectionDetail }>('/SProForum/sectionInfo', { id }),
      bff.get<StarList<StarPost>>('/SProForum/postList', {
        searchParams: JSON.stringify(searchFor('created')),
        limit: PAGE_SIZE,
        page: 1,
        order: 'created'
      }),
      // 签到配置只有登录后才有意义：游客也调会白打一次上游，还可能被当成匿名 token
      auth.logged
        ? bff.get<{ code: number; data?: StarSectionSigninConfig }>('/task/sectionSignin/config', { sectionId: id })
        : Promise.resolve(null)
    ])
    return {
      info: info?.data ?? null,
      posts: posts?.code === 1 ? posts.data : [],
      total: posts?.total ?? 0,
      signin: signin?.data ?? null
    }
  }, { watch: [uid] })

  const topsTask = useAsyncData('section-top-' + id, async () => {
    const [g, s] = await Promise.all([
      bff.get<StarList<StarPost>>('/SProForum/postList', {
        searchParams: JSON.stringify({ status: '1', isTop: '2' }),
        limit: 5,
        page: 1
      }),
      bff.get<StarList<StarPost>>('/SProForum/postList', {
        searchParams: JSON.stringify({ section: id, status: '1', isTop: '1' }),
        limit: 5,
        page: 1
      })
    ])
    const mark = (list?: StarPost[], flag?: string) => (list || []).map(p => ({ ...p, isTop: Number(flag) }))
    return [...mark(g?.code === 1 ? g.data : [], '2'), ...mark(s?.code === 1 ? s.data : [], '1')]
  }, { watch: [uid] })

  const [{ data, refresh }, { data: tops }] = await Promise.all([main, topsTask])

  const info = ref<StarSectionDetail | null>(null)
  const posts = ref<StarPost[]>([])
  const total = ref<number>(0)
  const signin = ref<StarSectionSigninConfig | null>(null)

  /**
   * 关注/签到成功后调 refresh() 只会刷新 useAsyncData 的 data，
   * 上面的本地 ref 必须跟着重建，否则按钮与签到态永远停在旧值。
   */
  function syncMain() {
    info.value = data.value?.info ?? null
    posts.value = data.value?.posts ?? []
    total.value = data.value?.total ?? 0
    signin.value = data.value?.signin ?? null
    page.value = 1
  }
  watch(data, syncMain, { immediate: true })
  const done = computed(() => posts.value.length >= total.value)

  /**
   * 「回复」保留全部主题，但把真正有评论的排前面、按 replyTime 倒序。
   * 上游会把 commentsNum=0 的帖子也按 replyTime 排进来：最后一条评论删除后
   * replyTime 没有回退，这类帖子会跑到最前。页签语义是回复，所以零评论主题
   * 统一沉底，组内再按创建时间倒序；不隐藏任何主题。
   */
  const replyTab = computed(() => SECTION_ORDERS[tab.value].key === 'replyTime')
  const visiblePosts = computed(() => {
    if (!replyTab.value) return posts.value
    return posts.value.slice().sort((a, b) => {
      const aReplied = Number(a.commentsNum || 0) > 0
      const bReplied = Number(b.commentsNum || 0) > 0
      if (aReplied !== bReplied) return aReplied ? -1 : 1
      if (!aReplied) return Number(b.created || 0) - Number(a.created || 0)
      return Number(b.replyTime || 0) - Number(a.replyTime || 0)
    })
  })

  const topList = ref<StarPost[]>(tops.value ?? [])
  // 登录态变了会重取置顶（refresh 只刷 main，不刷 topsTask）：本地 ref 要同步跟上
  watch(tops, (next) => {
    topList.value = next ?? []
  })

  // 取不到圈子就是不存在：code!=1 时不会进 error，只留下空 info，页面会假装成功
  if (!info.value) {
    throw createError({ statusCode: 404, statusMessage: '这个圈子不存在' })
  }

  const joined = computed(() => Number(info.value?.isFollow || 0) === 1)
  const signed = computed(() => signin.value?.signedToday === true)
  const signinOpen = computed(() => {
    const s = signin.value
    if (!s) return false
    return !(s.enabled === false || s.enabled === 0)
  })
  const moderators = computed<StarModerator[]>(() => info.value?.moderators ?? [])
  /** 与 App 同序：签到配置的 totalDays 优先，圈子信息里的 clockNum 兜后用（sectionInfo 会滞后一天） */
  const signinDays = computed(() => {
    const fromConfig = signin.value?.totalDays
    if (fromConfig != null) return Number(fromConfig) || 0
    return Number(info.value?.clockNum ?? 0)
  })
  const backSrc = computed(() => info.value?.bg || info.value?.pic || '')

  /** 切页签连点：只有最后一次的响应能落地 */
  let tabSeq = 0

  async function switchTab(i: number) {
    if (i === tab.value || busy.value) return
    const mine = ++tabSeq
    const prev = tab.value
    tab.value = i
    busy.value = true
    note.value = ''
    try {
      const res = await bff.get<StarList<StarPost>>('/SProForum/postList', {
        searchParams: JSON.stringify(searchFor(SECTION_ORDERS[i].key)),
        limit: PAGE_SIZE,
        page: 1,
        order: orderFor(SECTION_ORDERS[i].key)
      })
      if (mine !== tabSeq) return
      if (res?.code === 1) {
        posts.value = res.data ?? []
        total.value = res.total ?? posts.value.length
        page.value = 1
      } else {
        // 取不到就退回原页签：否则页签高亮换了、下面还是旧排序的列表
        tab.value = prev
        note.value = res?.msg || '这个页签暂时取不到'
      }
    } finally {
      if (mine === tabSeq) busy.value = false
    }
  }

  async function loadMore() {
    if (busy.value || done.value) return
    busy.value = true
    try {
      const next = page.value + 1
      const res = await bff.get<StarList<StarPost>>('/SProForum/postList', {
        searchParams: JSON.stringify(searchFor(order.value)),
        limit: PAGE_SIZE,
        page: next,
        order: orderFor(order.value)
      })
      if (res?.code !== 1) {
        note.value = res?.msg || '加载失败，稍后再试'
        return
      }
      const list = res.data ?? []
      if (list.length) {
        posts.value = posts.value.concat(list)
        page.value = next
        total.value = res.total ?? total.value
      } else {
        total.value = posts.value.length
      }
    } finally {
      busy.value = false
    }
  }

  async function toggleFollow() {
    if (!canAct.value) {
      await navigateTo('/login?from=' + encodeURIComponent(route.fullPath))
      return
    }
    if (busy.value) return
    busy.value = true
    try {
      const type = joined.value ? 0 : 1
      const res = await bff.get<{ code: number; msg?: string }>('/SProForum/sectionFollow', { sectionId: id, type })
      note.value = res?.code === 1 ? (type === 1 ? '加入了这个圈子' : '退出了这个圈子') : res?.msg || '操作没成功'
      if (res?.code === 1) await refresh()
    } finally {
      busy.value = false
    }
  }

  async function doSignin() {
    if (!canAct.value) {
      await navigateTo('/login?from=' + encodeURIComponent(route.fullPath))
      return
    }
    if (busy.value) return
    busy.value = true
    note.value = ''
    try {
      const res = await $fetch<{ code: number; msg?: string; data?: StarSectionSigninConfig }>('/api/sign', {
        method: 'POST',
        body: { kind: 'sectionSignin', sectionId: id }
      })
      note.value = res?.code === 1 ? '签到成功' : res?.msg || '签到没成功'
      if (res?.code === 1) await refresh()
    } finally {
      busy.value = false
    }
  }

  // 交回 refs（不是 reactive）：页面解构后用 ref 才能保住响应性，模板里自动解包。
  return {
    id,
    tab,
    busy,
    note,
    info,
    posts,
    visiblePosts,
    total,
    signin,
    topList,
    done,
    joined,
    signed,
    signinOpen,
    moderators,
    signinDays,
    backSrc,
    refresh,
    switchTab,
    loadMore,
    toggleFollow,
    doSignin
  }
}
