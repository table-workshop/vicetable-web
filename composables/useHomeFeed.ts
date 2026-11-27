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

/** App homeDataConfig.dataLimits.bottomLoadPageSize = 6（pages/tabPage/home.vue:341） */
const HOME_PAGE_SIZE = 6

export async function useHomeFeed() {
  const api = useBff()
  const auth = useAuth()
  const appKey = String(useRuntimeConfig().public.multiAppKey)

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

  const { data } = await useAsyncData('home', async () => {
    const [swiper, top, grid, hot, recent, sect, latest, adImage, appInfo, ads] = await Promise.all([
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
      list('created', HOME_PAGE_SIZE),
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
      latest: latest?.code === 1 ? latest.data : [],
      latestTotal: latest?.total ?? 0,
      // App pages/tabPage/home.vue:1872-1884：swiperTzList = swiper.concat(swiperAdList)，
      // 广告图排在帖子后面；adimage_sl 为 0 时这里天然是空数组。
      swiperAd: (adImage?.code === 1 ? adImage.data : []).map(a => ({ ...a, cap: '广告' })),
      notice: noticeRaw,
      pushAds: ads?.code === 1 ? ads.data : [],
      // 未登录 → 0（按非会员处理，与 App `isvip == 0` 才插推流广告一致）
      isVip: Number(auth.user?.isvip ?? 0) || 0
    }
  }, { watch: [() => Number(auth.user?.uid || 0)] })

  const swiper = computed(() => data.value?.swiper ?? [])
  const swiperAd = computed(() => data.value?.swiperAd ?? [])
  const notice = computed(() => data.value?.notice ?? '')
  const top = computed(() => data.value?.top ?? [])
  const grid = computed(() => data.value?.grid ?? [])
  const hot = computed(() => data.value?.hot ?? [])
  const recent = computed(() => data.value?.recent ?? [])
  const sections = computed(() => data.value?.sections ?? [])
  const pushAds = computed(() => data.value?.pushAds ?? [])

  const page = ref(1)
  const extra = ref<StarPost[]>([])
  // 用后端返回的 total 判到底，不用「刚好 6 条」猜（API 已给 total）
  const total = computed(() => data.value?.latestTotal ?? 0)
  const busy = ref(false)
  const note = ref('')
  const done = ref(false)

  const all = computed(() => {
    const first = data.value?.latest ?? []
    const seen = new Set<number>()
    return [...first, ...extra.value].filter(p => {
      if (seen.has(p.id)) return false
      seen.add(p.id)
      return true
    })
  })

  const hasMore = computed(() =>
    !done.value && (total.value ? all.value.length < total.value : all.value.length >= HOME_PAGE_SIZE)
  )

  /**
   * 列表里随机插一条推流广告。
   * App pages/tabPage/home.vue:2015-2045 的做法是：非 VIP、且后台有 type=0 的推流广告时，
   * 取 rand = floor(random * len)，在遍历到第 rand 条之后再 push 一条 isAds=1 的广告。
   * 网页端 SSR 拿不到 localStorage，也不能在渲染期 roll 随机数（会和客户端不一致），
   * 所以整条链路放到 onMounted 里算一次。
   */
  const rows = computed<HomeAdRow[]>(() => {
    const source = all.value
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
    if (vip === 0 && pushAds.value.length && all.value.length) {
      adIndex.value = Math.floor(Math.random() * all.value.length)
    }
  }

  // 登录/退出后 data 会重取：清掉另一个身份的翻页结果，再按新身份重摇推流广告位置
  watch(data, () => {
    extra.value = []
    page.value = 1
    done.value = false
    rollAd()
  })

  async function loadMore() {
    if (busy.value || done.value) return
    busy.value = true
    note.value = ''
    try {
      const next = page.value + 1
      const real = await api.get<StarList<StarPost>>('/SProForum/postList', {
        searchParams: JSON.stringify({ status: '1' }),
        limit: HOME_PAGE_SIZE,
        page: next,
        order: 'created'
      })
      if (real?.code !== 1) {
        note.value = real?.msg || '加载失败，稍后再试'
        return
      }
      const got = real.data ?? []
      if (!got.length) {
        done.value = true
        return
      }
      extra.value = [...extra.value, ...got]
      page.value = next
      if (total.value && all.value.length >= total.value) done.value = true
    } finally {
      busy.value = false
    }
  }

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
    all,
    busy,
    note,
    hasMore,
    loadMore
  }
}
