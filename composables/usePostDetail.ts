import { useAppInfo } from '~/composables/useAppInfo'
import type {
  StarAd,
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
  section: StarSectionDetail | null
  shop: StarShopItem[]
  ads: StarAd[]
  purviews: { sectionId: number; purview: number }[]
  commented: boolean
}

function stripLockedBodies(text: string, canSeeHidden: boolean, canSeeVip: boolean): string {
  let out = text
  if (!canSeeHidden) out = out.replace(/\[hide\][\s\S]*?\[\/hide\]/gi, '[hide][/hide]')
  if (!canSeeVip) out = out.replace(/\[vip\][\s\S]*?\[\/vip\]/gi, '[vip][/vip]')
  return out
}

/**
 * 帖子详情页的取数（只负责取数，派生展示数据在 `utils/postView.ts`）。
 * 每一路调用都对齐 App 的对应位置，注释里写的是 App 侧出处。
 */
export async function usePostDetail(id: number) {
  const bff = useBff()
  const auth = useAuth()
  const myUid = computed(() => Number(auth.user?.uid || 0))
  // 站点开关是公开接口，单独取（useAsyncData 的 loader 里拿不到 Nuxt 上下文）
  const { app } = useAppInfo()

  // SSR 要等它落地：否则页面在 setup 阶段读到的是 default(null)，会误判「帖子不存在」
  const { data, error, refresh } = await useAsyncData<PostDetailData>(
    'post-' + id,
    async () => {
      // App pages/forum/info.vue:1736-1770：评论主列表只传 forumid；只有「只看楼主」才加 uid
      // （后端把 uid 当作者过滤，误传 0 会清空列表）。
      const [post, comments, reward, tip] = await Promise.all([
        bff.get<{ code: number; data?: StarPost }>('/SProForum/postInfo', { id }),
        bff.get<StarList<StarComment>>('/SProForum/postCommentList', {
          searchParams: JSON.stringify({ forumid: id }),
          limit: 10,
          page: 1
        }),
        bff.get<StarList<StarRewardLog>>('/SProForum/postRewardList', { id, limit: 15, page: 1 }),
        bff.get<{ code: number; data?: { tipPlatformRate?: number } }>('/task/tipConfig', {})
      ])
      // bff 在传输失败时返回 null；页面按 post 为空分 404/502，这里不再抛
      const one = post?.code === 1 ? post.data ?? null : null
      const sectionId = one?.section

      // 这五路只依赖 `one`（或不依赖），彼此没有先后：串着 await 会把首屏拖成五段 RTT。
      const [section, shop, ads, purview, mine] = await Promise.all([
        // postInfo 不带 sectionJson（实测恒 null），圈子信息另取 sectionInfo
        sectionId
          ? bff.get<{ code: number; data?: StarSectionDetail }>('/SProForum/sectionInfo', { id: sectionId })
          : Promise.resolve(null),
        // App pages/forum/info.vue:2714-2778 getShopList：按 sid 查，limit:1、page:1
        // 没有 sid 的帖子不查 —— id=0 会让后端回落到第一条店铺，挂上与帖子无关的商品
        one?.sid
          ? bff.get<StarList<StarShopItem>>('/SProShop/shopList', {
              searchParams: JSON.stringify({ id: one.sid }),
              limit: 1,
              page: 1
            })
          : Promise.resolve(null),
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
      const rewardList = reward?.code === 1 ? reward.data ?? [] : []
      const myPurview = purview?.data?.find((item) => item.sectionId === sectionId)?.purview ?? 0

      if (one) {
        // 详情页的 SSR payload 也会被未登录用户读到。DOM 里藏起来不够，
        // 先把看不见的块正文从数据层去掉，renderRich 仍按标记显示锁定提示。
        const isAuthor = myUid.value > 0 && one.authorId === myUid.value
        const canSeeHidden = isAuthor || myPurview >= 1 || mineCount > 0
        const canSeeVip = isAuthor || myPurview >= 1 || auth.isVip
        one.title = stripLockedBodies(one.title || '', canSeeHidden, canSeeVip)
        one.text = stripLockedBodies(one.text || '', canSeeHidden, canSeeVip)
      }

      return {
        post: one,
        comments: commentList,
        total: comments?.total ?? commentList.length,
        rewards: rewardList,
        rewardTotal: rewardList.reduce((n, r) => n + Number(r.num || 0), 0),
        tipRate: Number(tip?.data?.tipPlatformRate ?? 0),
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
