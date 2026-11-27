import type {
  StarAd,
  StarAppSwitch,
  StarComment,
  StarList,
  StarPost,
  StarRewardLog,
  StarSectionDetail,
  StarShopItem
} from '~/types/starpro'

interface PostDetailData {
  post: StarPost | null
  comments: StarComment[]
  total: number
  rewards: StarRewardLog[]
  rewardTotal: number
  tipRate: number
  app: StarAppSwitch | null
  section: StarSectionDetail | null
  shop: StarShopItem[]
  ads: StarAd[]
  purviews: { sectionId: number; purview: number }[]
  commented: boolean
}

/**
 * 帖子详情页的取数（只负责取数，派生展示数据在 `utils/postView.ts`）。
 * 每一路调用都对齐 App 的对应位置，注释里写的是 App 侧出处。
 */
export async function usePostDetail(id: number) {
  const bff = useBff()
  const auth = useAuth()
  const myUid = computed(() => Number(auth.user?.uid || 0))
  const appKey = String(useRuntimeConfig().public.multiAppKey)

  // SSR 要等它落地：否则页面在 setup 阶段读到的是 default(null)，会误判「帖子不存在」
  const { data, error, refresh } = await useAsyncData<PostDetailData>(
    'post-' + id,
    async () => {
      // App pages/forum/info.vue:1736-1770：评论主列表只传 forumid；只有「只看楼主」才加 uid
      // （后端把 uid 当作者过滤，误传 0 会清空列表）。
      const [post, comments, reward, tip, app] = await Promise.all([
        bff.get<{ code: number; data?: StarPost }>('/SProForum/postInfo', { id }),
        bff.get<StarList<StarComment>>('/SProForum/postCommentList', {
          searchParams: JSON.stringify({ forumid: id }),
          limit: 10,
          page: 1
        }),
        bff.get<StarList<StarRewardLog>>('/SProForum/postRewardList', { id, limit: 15, page: 1 }),
        bff.get<{ code: number; data?: { tipPlatformRate?: number } }>('/task/tipConfig', {}),
        // App pages/forum/info.vue:1187-1197 getopset + utils/multiAppInfo.js 的字段映射：
        // tippingEnabled→dsof、shareEnabled→shareof、currencyName
        bff.get<{ code: number; data?: StarAppSwitch }>('/SProMultiApp/info', { key: appKey })
      ])
      // bff 在传输失败时返回 null；这不是「帖子不存在」，抛出去让页面按 502 处理
      if (!post) throw createError({ statusCode: 502, statusMessage: '帖子没取回来' })
      const one = post.code === 1 ? post.data ?? null : null
      const sectionId = one?.section

      // 这五路只依赖 `one`（或不依赖），彼此没有先后：串着 await 会把首屏拖成五段 RTT。
      const [section, shop, ads, purview, mine] = await Promise.all([
        // postInfo 不带 sectionJson（实测恒 null），圈子信息另取 sectionInfo
        sectionId
          ? bff.get<{ code: number; data?: StarSectionDetail }>('/SProForum/sectionInfo', { id: sectionId })
          : Promise.resolve(null),
        // App pages/forum/info.vue:2714-2778 getShopList：按 sid 查，limit:1、page:1
        bff.get<StarList<StarShopItem>>('/SProShop/shopList', {
          searchParams: JSON.stringify({ id: one?.sid || 0 }),
          limit: 1,
          page: 1
        }),
        // App pages/tabPage/home.vue:1071-1090 getAdsList：type=1 是横幅位
        bff.get<StarList<StarAd>>('/SProAds/adsList', {
          searchParams: JSON.stringify({ type: 1 }),
          limit: 100
        }),
        // App pages/forum/info.vue:2246-2293 userPurview：必须带自己的 uid 且只在登录后调用。
        // 不传 uid 时后端会回落到站点第一个用户的任命 —— 那是「访客被当成圈主管理员」的成因。
        myUid.value
          ? bff.get<{ code: number; data?: { sectionId: number; purview: number }[] }>(
              '/SProForum/userPurview',
              { uid: myUid.value }
            )
          : Promise.resolve(null),
        // App pages/forum/info.vue:1683-1728 getIsCommentsList：判断「我评论过没有」以解锁 [hide]
        myUid.value
          ? bff.get<StarList<StarComment>>('/SProForum/postCommentList', {
              searchParams: JSON.stringify({ forumid: id, uid: myUid.value }),
              limit: 2,
              page: 1
            })
          : Promise.resolve(null)
      ])

      const commentList = comments?.code === 1 ? comments.data ?? [] : []
      const mineCount = mine?.code === 1 ? mine.total ?? mine.data?.length ?? 0 : 0

      return {
        post: one,
        comments: commentList,
        total: comments?.total ?? commentList.length,
        rewards: reward?.code === 1 ? reward.data ?? [] : [],
        rewardTotal: (reward?.code === 1 ? reward.data ?? [] : []).reduce(
          (n, r) => n + Number(r.num || 0),
          0
        ),
        tipRate: Number(tip?.data?.tipPlatformRate ?? 0),
        app: app?.data ?? null,
        section: section?.code === 1 ? section.data ?? null : null,
        shop: shop?.code === 1 ? shop.data ?? [] : [],
        ads: ads?.code === 1 ? ads.data ?? [] : [],
        purviews: purview?.code === 1 ? purview.data ?? [] : [],
        commented: mineCount > 0
      }
    },
    { watch: [myUid] }
  )

  const post = computed<StarPost | null>(() => data.value?.post ?? null)
  const comments = computed<StarComment[]>(() => data.value?.comments ?? [])
  const total = computed(() => data.value?.total ?? 0)
  const rewards = computed<StarRewardLog[]>(() => data.value?.rewards ?? [])
  const rewardTotal = computed(() => data.value?.rewardTotal ?? 0)
  const tipRate = computed(() => data.value?.tipRate ?? 0)
  const app = computed<StarAppSwitch | null>(() => data.value?.app ?? null)
  const section = computed<StarSectionDetail | null>(() => data.value?.section ?? null)
  const shopList = computed<StarShopItem[]>(() => data.value?.shop ?? [])
  const adList = computed<StarAd[]>(() => data.value?.ads ?? [])
  const purviews = computed(() => data.value?.purviews ?? [])
  const commented = computed(() => data.value?.commented ?? false)

  return {
    post,
    comments,
    total,
    rewards,
    rewardTotal,
    tipRate,
    app,
    section,
    shopList,
    adList,
    purviews,
    commented,
    error,
    refresh,
    myUid
  }
}
