import type { StarList, StarPost, StarSection } from '~/types/starpro'
import { postImages } from '~/utils/postMedia'

/**
 * 首页的数据源。视图在 pages/index.vue，这里只管取数与翻页。
 *
 * App 的首页除 four postList 之外还吃三样东西（都不在 postList 里）：
 *  - 轮播广告图：插件 PHP 接口 adimg2（另一个域名，走 /api/ads/image 代理）
 *  - 公告：SProMultiApp/info 的 noticeContent
 *  - 推流广告：SProAds/adsList type=0
 */
interface HomeAdRow {
  key: string
  post: StarPost
  ad?: { img: string; url?: string; name?: string }
}

/** 每页主题数；分页由首页的 Pager 控制 */
const HOME_PAGE_SIZE = 10

export async function useHomeFeed() {
  const api = useBff()
  const auth = useAuth()
  const route = useRoute()
  const appKey = String(useRuntimeConfig().public.multiAppKey)

  const requestedPage = computed(() => {
    const raw = Array.isArray(route.query.page) ? route.query.page[0] : route.query.page
    const n = Number(raw)
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1
  })

  const cover = (p: StarPost) => postImages(p)[0] || ''

  const list = (order: string, limit: number, extra: Record<string, string> = {}) =>
    api.get<StarList<StarPost>>('/SProForum/postList', {
      searchParams: JSON.stringify({ status: '1', ...extra }),
      limit,
      page: 1,
      ...(order ? { order } : {})
    })

  // onMounted 必须在第一个 await 之前注册，否则 Vue 会报「no active component instance」
  const adIndex = ref(-1)
  onMounted(rollAd)

  // 主题列表单独取数：翻页只刷新这一块，轮播/公告/侧栏不跟着重取。
  // 必须在任何 await 之前启动，否则 SSR 会丢掉 Nuxt 实例上下文。
  const latestTask = useAsyncData(
    'home-latest',
    async () => {
      const res = await api.get<StarList<StarPost>>('/SProForum/postList', {
        searchParams: JSON.stringify({ status: '1' }),
        limit: HOME_PAGE_SIZE,
        page: requestedPage.value,
        order: 'created'
      })
      return {
        posts: res?.code === 1 ? res.data : [],
        total: res?.total ?? 0,
        msg: res?.code === 1 ? '' : (res?.msg || '加载失败，稍后再试')
      }
    },
    { watch: [requestedPage] }
  )

  const { data } = await useAsyncData('home', async () => {
    const [swiper, top, grid, hot, recent, sect, adImage, appInfo, ads] = await Promise.all([
      api.get<StarList<StarPost>>('/SProForum/postList', {
        searchParams: JSON.stringify({ isswiper: '1' }),
        limit: 5,
        page: 1
      }),
      api.get<StarList<StarPost>>('/SProForum/postList', {
        searchParams: JSON.stringify({ status: '1', isTop: '2' }),
        limit: 5,
        page: 1
      }),
      list('likes', 8),
      list('views', 8),
      list('replyTime', 8),
      api.get<StarList<StarSection>>('/SProForum/sectionList', {
        searchParams: JSON.stringify({ isrecommend: 1 }),
        limit: 8,
        page: 1
      }),
      // 代理路由与 apiGet 都自带失败分支（返回 code:0），这里不再叠一层 catch
      $fetch<{ code: number; data: { img: string; url: string }[] }>('/api/ads/image'),
      api.get<{ code: number; data?: Record<string, unknown> }>('/SProMultiApp/info', { key: appKey }),
      api.get<StarList<Record<string, unknown>>>('/SProAds/adsList', {
        searchParams: JSON.stringify({ type: 0 }),
        limit: 100,
        page: 1
      })
    ])

    // 公告正文：后台字段 noticeContent（labelCn「公告内容」，description 写的是
    // 「首页滚动公告显示内容，支持简单 HTML/CSS」）。App 用 `<uni-notice-bar :text>`
    // （组件内部 `{{text}}`）当纯文本渲染，这里同样不 v-html —— 剥掉标签只留文字，
    // 再把被标签切开的中文标点前多余空格收掉，避免单行条里出现「维护通知 ：」这种缝。
    const noticeRaw = String((appInfo?.data as Record<string, unknown> | undefined)?.noticeContent ?? '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/\s+([，。：；！？、）】」』”’])/g, '$1')
      .replace(/([（【「『“‘])\s+/g, '$1')
      .trim()

    return {
      swiper: (swiper?.code === 1 ? swiper.data : []).filter(p => !!cover(p)),
      top: top?.code === 1 ? top.data : [],
      grid: grid?.code === 1 ? grid.data : [],
      hot: hot?.code === 1 ? hot.data : [],
      recent: recent?.code === 1 ? recent.data : [],
      sections: sect?.code === 1 ? sect.data : [],
      // App pages/tabPage/home.vue:1872-1884：swiperTzList = swiper.concat(swiperAdList)，
      // 广告图排在帖子后面；adimage_sl 为 0 时这里天然是空数组。
      swiperAd: (adImage?.code === 1 ? adImage.data : []).map(a => ({ ...a, cap: '广告' })),
      notice: noticeRaw,
      pushAds: ads?.code === 1 ? ads.data : [],
      // 未登录 → 0（按非会员处理，与 App `isvip == 0` 才插推流广告一致）
      isVip: Number(auth.user?.isvip ?? 0) || 0
    }
  }, { watch: [() => Number(auth.user?.uid || 0)] })

  const { data: latestPage, pending: latestPending } = await latestTask

  const swiper = computed(() => data.value?.swiper ?? [])
  const swiperAd = computed(() => data.value?.swiperAd ?? [])
  const notice = computed(() => data.value?.notice ?? '')
  const top = computed(() => data.value?.top ?? [])
  const grid = computed(() => data.value?.grid ?? [])
  const hot = computed(() => data.value?.hot ?? [])
  const recent = computed(() => data.value?.recent ?? [])
  const sections = computed(() => data.value?.sections ?? [])
  const pushAds = computed(() => data.value?.pushAds ?? [])

  const page = requestedPage
  const latest = computed(() => latestPage.value?.posts ?? [])
  const total = computed(() => latestPage.value?.total ?? 0)
  const totalPages = computed(() => Math.max(1, Math.ceil(total.value / HOME_PAGE_SIZE)))
  const note = computed(() => latestPage.value?.msg || '')

  /**
   * 列表里随机插一条推流广告。
   * App pages/tabPage/home.vue:2015-2045 的做法是：非 VIP、且后台有 type=0 的推流广告时，
   * 取 rand = floor(random * len)，在遍历到第 rand 条之后再 push 一条 isAds=1 的广告。
   * 网页端 SSR 拿不到 localStorage，也不能在渲染期 roll 随机数（会和客户端不一致），
   * 所以整条链路放到 onMounted 里算一次。
   */
  const rows = computed<HomeAdRow[]>(() => {
    const source = latest.value
    const out: HomeAdRow[] = []
    const ad = pushAds.value[0]
    for (let i = 0; i < source.length; i++) {
      const p = source[i]
      out.push({ key: 'p' + p.id, post: p })
      if (ad && i === adIndex.value) {
        out.push({
          key: 'ad' + i,
          post: p,
          ad: { img: String(ad.img || ''), url: String(ad.url || ''), name: String(ad.name || '') }
        })
      }
    }
    return out
  })

  /** 只有非会员才看得到推流广告（App: isvip == 0 才插） */
  function rollAd() {
    adIndex.value = -1
    const vip = Number(data.value?.isVip ?? 0) || 0
    if (vip === 0 && pushAds.value.length && latest.value.length) {
      adIndex.value = Math.floor(Math.random() * latest.value.length)
    }
  }

  // 登录/退出或翻页后，按当前页重新摇推流广告位置
  watch(data, rollAd)
  watch(latestPage, rollAd)

  // 交回 refs（不是 reactive）：页面解构后用 ref 才能保住响应性，模板里自动解包。
  return {
    swiper,
    swiperAd,
    notice,
    top,
    grid,
    hot,
    recent,
    sections,
    rows,
    latest,
    page,
    total,
    totalPages,
    pending: latestPending,
    note
  }
}
