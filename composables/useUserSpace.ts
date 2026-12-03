import type { StarList, StarPost, StarProfile, StarSpace } from '~/types/starpro'
import { copyText } from '~/utils/clipboard'
import { initialUpper } from '~/utils/text'
import { shanghaiDateTime } from '~/utils/time'

/** 每页条数（App `pages/contents/userinfo.vue` 帖子与动态都是 limit 10） */
export const USER_PAGE_SIZE = 10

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
 *
 * 帖子/动态使用页码分页：切换页时替换当前列表，不再追加。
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
      /** 注册时间只在本人 userData 里返回；公开 userInfo 没有这个字段 */
      const askCreated = myUid.value !== 0 && myUid.value === uid
      const [profile, posts, spaces, follow, ownerData] = await Promise.all([
        bff.get<{ code: number; msg?: string; data: StarProfile }>('/SProUsers/userInfo', { key: uid }),
        bff.get<StarList<StarPost>>('/SProForum/postList', {
          searchParams: JSON.stringify({ status: '1', authorId: uid }),
          limit: USER_PAGE_SIZE,
          page: 1,
          order: 'created'
        }),
        bff.get<StarList<StarSpace>>('/SProSpace/spaceList', {
          searchParams: JSON.stringify({ uid }),
          limit: USER_PAGE_SIZE,
          page: 1,
          order: 'created'
        }),
        askFollow ? bff.get<{ code?: number }>('/SProUsers/isFollow', { touid: uid }) : Promise.resolve(null),
        askCreated
          ? bff.get<{ code?: number; data?: { created?: number | string } }>('/SProUsers/userData', {})
          : Promise.resolve(null)
      ])
      // bff 传输失败返回 null：页面按 profile 为空分 404/502
      return {
        profile: profile?.code === 1 ? profile.data ?? null : null,
        posts: posts?.code === 1 ? posts.data || [] : [],
        postTotal: Number(posts?.total || 0),
        spaces: spaces?.code === 1 ? spaces.data || [] : [],
        spaceTotal: Number(spaces?.total || 0),
        followed: follow ? Number(follow.code) === 1 : false,
        created: ownerData?.code === 1 ? Number(ownerData.data?.created || 0) : 0
      }
    },
    { watch: [myUid] }
  )

  const profile = computed<StarProfile | null>(() => data.value?.profile ?? null)
  const posts = ref<StarPost[]>([...(data.value?.posts || [])])
  const spaces = ref<StarSpace[]>([...(data.value?.spaces || [])])
  const postTotal = ref(Number(data.value?.postTotal || 0))
  const spaceTotal = ref(Number(data.value?.spaceTotal || 0))

  const tab = ref<UserTab>('post')
  const page = ref(1)
  const loadedPage = reactive<Record<UserTab, number>>({ post: 1, space: 1 })
  const busy = ref(false)
  const pageBusy = ref(false)

  const isSelf = computed(() => myUid.value !== 0 && myUid.value === uid)
  const followed = ref(Boolean(data.value?.followed))

  watch(data, (next) => {
    followed.value = Boolean(next?.followed)
    posts.value = [...(next?.posts || [])]
    spaces.value = [...(next?.spaces || [])]
    postTotal.value = Number(next?.postTotal || 0)
    spaceTotal.value = Number(next?.spaceTotal || 0)
    page.value = 1
    loadedPage.post = 1
    loadedPage.space = 1
  })

  const displayName = computed(() => profile.value?.screenName || profile.value?.name || '这位')
  const initial = computed(() => initialUpper(displayName.value))
  const intro = computed(() => profile.value?.introduce || 'Ta 还没有个人介绍')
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
  /** App `userinfo.vue` 把 `url` 直接当性别图名：man / woman */
  const gender = computed(() => {
    const v = String(profile.value?.url || '')
    return v === 'man' || v === 'woman' ? v : ''
  })
  const local = computed(() => localOf(profile.value?.local))
  const created = computed(() => Number(data.value?.created || profile.value?.created || 0))
  const joined = computed(() => {
    if (!created.value) return ''
    const { year, month } = shanghaiDateTime(created.value)
    return `${year} 年 ${Number(month)} 月`
  })
  /** userInfo 的 posttime 是最近活跃，不是注册时间；公开主页不能冒充“加入于” */
  const lastActive = computed(() => {
    const ts = Number(profile.value?.posttime || 0)
    if (!ts) return ''
    const { year, month } = shanghaiDateTime(ts)
    return `${year} 年 ${Number(month)} 月`
  })

  const totalCount = computed(() => (tab.value === 'post' ? postTotal.value : spaceTotal.value))
  const totalPages = computed(() => Math.max(1, Math.ceil(totalCount.value / USER_PAGE_SIZE)))
  const tabs = computed<UserTabRow[]>(() => [
    { key: 'post', label: '帖子', count: postTotal.value },
    { key: 'space', label: '动态', count: spaceTotal.value }
  ])
  const emptyText = computed(() => (tab.value === 'post' ? '暂时没有帖子' : '暂时没有动态'))

  let requestSeq = 0

  async function loadPage(key: UserTab, target: number, quiet = false): Promise<boolean> {
    const request = ++requestSeq
    if (!quiet) pageBusy.value = true
    try {
      if (key === 'post') {
        const res = await bff.get<StarList<StarPost>>('/SProForum/postList', {
          searchParams: JSON.stringify({ status: '1', authorId: uid }),
          limit: USER_PAGE_SIZE,
          page: target,
          order: 'created'
        })
        if (request !== requestSeq || tab.value !== key) return false
        if (res?.code !== 1) {
          feedback.note.value = res?.msg || '这一页暂时取不到'
          return false
        }
        posts.value = [...(res.data || [])]
        postTotal.value = Number(res.total || postTotal.value)
      } else {
        const res = await bff.get<StarList<StarSpace>>('/SProSpace/spaceList', {
          searchParams: JSON.stringify({ uid }),
          limit: USER_PAGE_SIZE,
          page: target,
          order: 'created'
        })
        if (request !== requestSeq || tab.value !== key) return false
        if (res?.code !== 1) {
          feedback.note.value = res?.msg || '这一页暂时取不到'
          return false
        }
        spaces.value = [...(res.data || [])]
        spaceTotal.value = Number(res.total || spaceTotal.value)
      }
      page.value = target
      loadedPage[key] = target
      return true
    } finally {
      if (!quiet && request === requestSeq) pageBusy.value = false
    }
  }

  async function scrollContent() {
    if (!import.meta.client) return
    await nextTick()
    document.getElementById('user-content')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function pickTab(key: UserTab) {
    if (key === tab.value && page.value === 1) {
      await scrollContent()
      return
    }
    tab.value = key
    page.value = 1
    // 已经加载过第 1 页时直接切换，不显示“正在翻页”
    if (loadedPage[key] !== 1) await loadPage(key, 1, true)
    await scrollContent()
  }

  async function goPage(next: number) {
    const target = Math.min(Math.max(1, next), totalPages.value)
    if (pageBusy.value || target === page.value) return
    if (await loadPage(tab.value, target)) await scrollContent()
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

  async function copyName() {
    const text = displayName.value
    const ok = await copyText(text)
    feedback.note.value = ok ? '昵称已复制：' + text : '复制没成功，手动选一下'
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
    postTotal,
    spaceTotal,
    totalCount,
    totalPages,
    page,
    pageBusy,
    tabs,
    tab,
    emptyText,
    busy,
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
    joined,
    lastActive,
    note: feedback.note,
    error,
    pickTab,
    goPage,
    toggleFollow,
    copyUid,
    copyName
  }
}
