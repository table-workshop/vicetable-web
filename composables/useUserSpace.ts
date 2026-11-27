import type { StarList, StarPost, StarProfile, StarSpace } from '~/types/starpro'
import { copyText } from '~/utils/clipboard'

/** 每页条数（App `pages/contents/userinfo.vue` 帖子与动态都是 limit 10） */
const USER_PAGE_SIZE = 10

export type UserTab = 'post' | 'space'

export interface UserTabRow {
  key: UserTab
  label: string
  count: number
}

/**
 * 用户主页取数与动作，对齐 App `pages/contents/userinfo.vue`。
 * 资料 `SProUsers/userInfo{key}`、帖子 `SProForum/postList{authorId,status:1}`、
 * 动态 `SProSpace/spaceList{uid}`、关注 `SProUsers/follow{touid,type}`。
 */
export async function useUserSpace(uid: number) {
  const bff = useBff()
  const auth = useAuth()
  const feedback = useFeedback()

  const myUid = computed(() => Number(auth.user?.uid || 0))
  const logged = computed(() => auth.logged)

  const { data, error } = await useAsyncData(
    'user-' + uid,
    async () => {
      /** 关注关系只能问 isFollow：userInfo 里的 isFollow 恒为 0（App 同样单独请求） */
      const askFollow = myUid.value !== 0 && myUid.value !== uid
      const [profile, posts, follow] = await Promise.all([
        bff.get<{ code: number; msg?: string; data: StarProfile }>('/SProUsers/userInfo', { key: uid }),
        bff.get<StarList<StarPost>>('/SProForum/postList', {
          searchParams: JSON.stringify({ status: '1', authorId: uid }),
          limit: USER_PAGE_SIZE,
          page: 1,
          order: 'created'
        }),
        askFollow ? bff.get<{ code?: number }>('/SProUsers/isFollow', { touid: uid }) : Promise.resolve(null)
      ])
      // bff 传输失败返回 null：这不是「用户不存在」，抛 502 让页面别报 404
      if (!profile) throw createError({ statusCode: 502, statusMessage: '用户资料没取回来' })
      return {
        profile: profile.code === 1 ? profile.data : null,
        posts: posts?.code === 1 ? posts.data || [] : [],
        postTotal: Number(posts?.total || 0),
        followed: follow ? Number(follow.code) === 1 : false
      }
    },
    { watch: [myUid] }
  )

  const profile = computed<StarProfile | null>(() => data.value?.profile ?? null)
  const posts = ref<StarPost[]>([...(data.value?.posts || [])])
  const postTotal = ref(Number(data.value?.postTotal || 0))
  const spaces = ref<StarSpace[]>([])
  const spaceTotal = ref(0)
  const spacesLoaded = ref(false)
  const spaceLoading = ref(false)
  const postDone = ref(false)
  const spaceDone = ref(false)

  const tab = ref<UserTab>('post')
  const postPage = ref(1)
  const spacePage = ref(1)
  const busy = ref(false)
  const moreBusy = ref(false)

  const isSelf = computed(() => myUid.value !== 0 && myUid.value === uid)
  const followed = ref(Boolean(data.value?.followed))
  /**
   * 登录态变化会重取 useAsyncData（watch myUid），但本地列表是 ref：
   * 不同步就会留着上一个身份看到的翻页结果与总数。这里跟着新数据回到第一页。
   */
  watch(data, (next) => {
    followed.value = Boolean(next?.followed)
    posts.value = [...(next?.posts || [])]
    postTotal.value = Number(next?.postTotal || 0)
    postPage.value = 1
    postDone.value = false
  })

  const displayName = computed(() => profile.value?.screenName || profile.value?.name || '这位')
  const initial = computed(() => (displayName.value || '·').slice(0, 1).toUpperCase())
  const intro = computed(() => profile.value?.introduce || 'Ta还没有个人介绍哦')
  const cover = computed(() => profile.value?.userBg || '')
  const vipOn = computed(() => Number(profile.value?.isvip || 0) > 0)
  const verified = computed(() => Number(profile.value?.lvrz || 0) === 1)
  const realName = computed(() => Number(profile.value?.smrz || 0) === 1)
  const customize = computed(() => String(profile.value?.customize || ''))
  const groupLabel = computed(() => {
    const g = String(profile.value?.groupKey || '')
    if (g === 'administrator') return '站长'
    if (g === 'editor') return '编辑'
    return ''
  })
  const gender = computed(() => {
    const v = String(profile.value?.url || '')
    return v === 'man' ? '男' : v === 'woman' ? '女' : ''
  })
  const local = computed(() => localOf(profile.value?.local))
  const tabs = computed<UserTabRow[]>(() => [
    { key: 'post', label: '帖子', count: postTotal.value },
    { key: 'space', label: '动态', count: spaceTotal.value }
  ])
  const listTotal = computed(() => (tab.value === 'post' ? postTotal.value : spaceTotal.value))
  const hasMore = computed(() => {
    if (tab.value === 'post') {
      // total 缺省时用「满一页」判断还有更多（与首页/评论同一套口径）
      return !postDone.value && (postTotal.value ? posts.value.length < postTotal.value : posts.value.length >= USER_PAGE_SIZE)
    }
    return !spaceDone.value && (spaceTotal.value ? spaces.value.length < spaceTotal.value : false)
  })
  const emptyText = computed(() => (tab.value === 'post' ? '还没有发过帖子。' : '还没有发过动态。'))

  async function loadSpaces() {
    if (spacesLoaded.value || spaceLoading.value) return
    spaceLoading.value = true
    try {
      const res = await bff.get<StarList<StarSpace>>('/SProSpace/spaceList', {
        searchParams: JSON.stringify({ uid }),
        limit: USER_PAGE_SIZE,
        page: 1,
        order: 'created'
      })
      if (res?.code !== 1) {
        feedback.note.value = res?.msg || '动态暂时取不到'
        return
      }
      const list = res.data || []
      spaces.value = list
      spaceTotal.value = Number(res.total || list.length)
      spacePage.value = 1
      spaceDone.value = list.length === 0
      spacesLoaded.value = true
    } finally {
      spaceLoading.value = false
    }
  }

  async function pickTab(key: UserTab) {
    if (tab.value === key) {
      if (key === 'space' && !spacesLoaded.value) await loadSpaces()
      return
    }
    tab.value = key
    if (key === 'space' && !spacesLoaded.value) await loadSpaces()
  }

  async function loadMore() {
    if (moreBusy.value || !hasMore.value) return
    moreBusy.value = true
    try {
      if (tab.value === 'post') {
        const next = postPage.value + 1
        const res = await bff.get<StarList<StarPost>>('/SProForum/postList', {
          searchParams: JSON.stringify({ status: '1', authorId: uid }),
          limit: USER_PAGE_SIZE,
          page: next,
          order: 'created'
        })
        if (res?.code !== 1) {
          feedback.note.value = res?.msg || '加载失败，稍后再试'
          return
        }
        const list = res.data || []
        if (!list.length) {
          postDone.value = true
          return
        }
        const seen = new Set(posts.value.map(p => p.id))
        posts.value = posts.value.concat(list.filter(p => !seen.has(p.id)))
        postPage.value = next
        postTotal.value = Number(res.total || postTotal.value)
        return
      }
      const next = spacePage.value + 1
      const res = await bff.get<StarList<StarSpace>>('/SProSpace/spaceList', {
        searchParams: JSON.stringify({ uid }),
        limit: USER_PAGE_SIZE,
        page: next,
        order: 'created'
      })
      if (res?.code !== 1) {
        feedback.note.value = res?.msg || '加载失败，稍后再试'
        return
      }
      const list = res.data || []
      if (!list.length) {
        spaceDone.value = true
        return
      }
      const seen = new Set(spaces.value.map(s => s.id))
      spaces.value = spaces.value.concat(list.filter(s => !seen.has(s.id)))
      spacePage.value = next
      spaceTotal.value = Number(res.total || spaceTotal.value)
    } finally {
      moreBusy.value = false
    }
  }

  async function toggleFollow() {
    if (!logged.value) {
      await navigateTo('/login?from=/user/' + uid)
      return
    }
    if (busy.value) return
    busy.value = true
    try {
      const next = followed.value ? 0 : 1
      const res = await bff.get<{ code: number; msg?: string }>('/SProUsers/follow', { touid: uid, type: next })
      if (res?.code === 1) {
        followed.value = next === 1
        feedback.note.value = next === 1 ? '关注上了' : '取消关注了'
      } else {
        feedback.note.value = res?.msg || '操作没成功'
      }
    } finally {
      busy.value = false
    }
  }

  async function copyUid() {
    const text = String(profile.value?.uid || uid)
    const ok = await copyText(text)
    feedback.note.value = ok ? 'ID 已复制：' + text : '复制没成功，手动选一下'
  }

  return {
    profile,
    posts,
    spaces,
    spaceTotal,
    tab,
    tabs,
    listTotal,
    hasMore,
    emptyText,
    busy,
    moreBusy,
    isSelf,
    followed,
    displayName,
    initial,
    intro,
    cover,
    vipOn,
    verified,
    realName,
    customize,
    groupLabel,
    gender,
    local,
    note: feedback.note,
    error,
    pickTab,
    loadMore,
    toggleFollow,
    copyUid
  }
}
