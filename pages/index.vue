<template>
  <main>
    <form class="vice-search" action="/search" role="search">
      <input name="q" type="search" placeholder="搜索一下" aria-label="搜索帖子" />
      <button class="vice-search__go" type="submit">搜</button>
    </form>

    <section class="vice" aria-label="罪恶城">
      <img class="vice__img" src="/vice/hero.jpg" alt="罪恶城天际线" fetchpriority="high" decoding="async" />
      <div class="vice__scrim" />
      <div class="container vice__body">
        
        <h1 class="vice__word"><span class="vice__kicker">TABLE WORKSHOP · GTA VI</span>罪恶城</h1>
        <p class="vice__sub">VICE TABLE<span>服务器好不好，插件说了算</span><span class="vice__avail">LEONIDA · NOW AVAILABLE</span></p>
      </div>
    </section>

    <!-- 轮播 + 公告同属一块（App pages/tabPage/home.vue:53-57 的公告条就紧贴在轮播与置顶之间，
         不单独占一段）。
         数据源：`SProMultiApp/info` 的 `noticeContent` —— 后台字段表里它是
         `{"key":"noticeContent","labelCn":"公告内容","description":"首页滚动公告显示内容，支持简单 HTML/CSS"}`
         （`typecho_multi_app.publicFieldMeta`，categoryId=home），也就是新版后台「公告内容」这一项；
         后台首页设置里那栏「滚动公告 / Noticeswitch」是 2.5 及以下旧版才生效的，已废弃不用。
         v2 配置里没有公告开关键，所以以内容非空为准，不去猜开关。 -->
    <section v-if="swiper.length || swiperAd.length || notice" class="band" aria-label="轮播与公告">
      <div class="container">
        <div v-if="swiper.length || swiperAd.length" class="rail rail--slides">
          <a v-for="p in swiper" :key="'s' + p.id" class="slide" :href="`/post/${p.id}`">
            <img v-if="img(p)" :src="img(p)" :alt="p.title" loading="lazy" />
            <span class="slide__cap">{{ cut(p.title, 40) }}</span>
          </a>
          <!-- 与 App pages/tabPage/home.vue:1872-1884 同款：swiperTzList = swiper.concat(swiperAdList)，
               广告图排在帖子后面。后台 adimg2 当前 adimage_sl=0，所以这块通常是空的。 -->
          <a
            v-for="(a, i) in swiperAd"
            :key="'sa' + i"
            class="slide"
            :href="a.url || '/#circles'"
            target="_blank"
            rel="noopener noreferrer nofollow"
          >
            <img :src="a.img" alt="轮播广告" loading="lazy" />
            <span class="slide__cap">{{ a.cap }}</span>
          </a>
        </div>

        <p v-if="notice" class="notice__row">
          <span class="notice__tag">公告</span>
          <span class="notice__text" :title="notice">{{ notice }}</span>
        </p>
      </div>
    </section>

    <section v-if="top.length" class="section section--tight">
      <div class="container">
        <div class="sec-head">
          <h2>全站置顶</h2>
        </div>
        <div class="rail">
          <a v-for="p in top" :key="'t' + p.id" class="card card--sm" :href="`/post/${p.id}`">
            <img v-if="img(p)" :src="img(p)" :alt="p.title" loading="lazy" />
            <span class="card__sec">{{ p.sectionJson?.name || '社区' }}</span>
            <span class="card__title">{{ cut(p.title, 34) }}</span>
          </a>
        </div>
      </div>
    </section>

    <section id="picks" v-if="grid.length" class="section section--tight">
      <div class="container">
        <div class="grid2">
          <PostCard v-for="p in grid" :key="'g' + p.id" :post="p" density="grid" />
        </div>
      </div>
    </section>

    <section id="circles" class="section section--shelf">
      <div class="container">
        <div class="sec-head">
          <h2>圈子推荐</h2>
          <!-- 与 App pages/tabPage/home.vue:97-101 同款：标题右侧「所有圈子」跳到圈子总览。
               网页端没有 /pages/forum/section 的对应页，链到榜单页的圈子榜（那里列了全部圈子）。 -->
          <a href="/rank?mode=circle">所有圈子</a>
        </div>
        <div class="sects">
          <a v-for="s in sections" :key="'s' + s.id" class="sect" :href="`/section/${s.id}`">
            <span class="sect__face" :style="s.pic ? { backgroundImage: `url(${s.pic})` } : {}">
              <template v-if="!s.pic">{{ s.name.charAt(0) }}</template>
            </span>
            <span class="sect__name">{{ s.name }}</span>
            <span class="sect__num">{{ s.followNum || 0 }} 人加入</span>
          </a>
        </div>
      </div>
    </section>

    <section v-if="hot.length" class="section section--tight">
      <div class="container">
        <div class="sec-head">
          <h2>近期热帖</h2>
        </div>
        <div class="rail">
          <a v-for="p in hot" :key="'h' + p.id" class="card card--md" :href="`/post/${p.id}`">
            <img v-if="img(p)" :src="img(p)" :alt="p.title" loading="lazy" />
            <span class="card__sec">{{ p.sectionJson?.name || '社区' }}</span>
            <span class="card__title">{{ cut(p.title, 40) }}</span>
            <span class="card__meta">
              <span>{{ p.views || 0 }} 浏览</span>
              <span>{{ p.likes || 0 }} 赞</span>
            </span>
          </a>
        </div>
      </div>
    </section>

    <section id="recent" v-if="recent.length" class="section section--tight">
      <div class="container">
        <div class="sec-head">
          <h2>最近热论</h2>
        </div>
        <div class="pcs">
          <PostCard v-for="p in recent" :key="'r' + p.id" :post="p" />
        </div>
      </div>
    </section>

    <section id="latest" class="section">
      <div class="container">
        <div class="sec-head">
          <h2>最新发布</h2>
        </div>
        <div class="pcs">
          <template v-for="r in rows" :key="r.key">
            <!-- 与 App pages/components/forumCardItem.vue:2 同款：isAds==1 时整张卡跳到广告地址，
                 标题用 name、标签写「广告」。后台 type=0 目前没有数据，所以平时不会出现。 -->
            <a
              v-if="r.ad"
              class="pc pc--ads"
              :href="r.ad.url || '/#circles'"
              target="_blank"
              rel="noopener noreferrer nofollow"
            >
              <img v-if="r.ad.img" class="pc__adsimg" :src="r.ad.img" :alt="r.ad.name || '广告'" loading="lazy" />
              <div class="pc__main">
                <p class="pc__adstag">广告</p>
                <p class="pc__title">{{ r.ad.name || '推广位' }}</p>
              </div>
            </a>
            <PostCard v-else :post="r.post" />
          </template>
        </div>
        <div class="more-row">
          <button v-if="hasMore" class="pill" type="button" :disabled="busy" @click="loadMore">
            {{ busy ? '取' : '更多' }}
          </button>
          <span v-else>到底了</span>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import type { StarList, StarPost, StarSection } from '~/types/starpro'
import { plainText } from '~/composables/useContentBlocks'
import { postImages } from '~/composables/usePostMedia'

const api = useStarApi()

const list = (order: string, limit: number, extra: Record<string, string> = {}) =>
  api.get<StarList<StarPost>>('/SProForum/postList', {
    searchParams: JSON.stringify({ status: '1', ...extra }),
    limit,
    page: 1,
    ...(order ? { order } : {})
  })

/**
 * 首页的四个数据源之外，App 还额外吃三样东西（都不在 postList 里）：
 *  - 轮播广告图：插件 PHP 接口 adimg2（另一个域名，走 /api/ads/image 代理）
 *  - 公告：SProMultiApp/info 的 noticeContent
 *  - 推流广告：SProAds/adsList type=0
 */
const { data } = await useAsyncData('home', async () => {
  const [swiper, top, grid, hot, recent, sect, latest, adImage, appInfo, ads, me] = await Promise.all([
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
    list('created', 6),
    $fetch<{ code: number; data: { img: string; url: string }[] }>('/api/ads/image').catch(() => ({ code: 0, data: [] })),
    api
      .get<{ code: number; data?: Record<string, unknown> }>('/SProMultiApp/info', { key: 'NrhhpE5P' })
      .catch(() => null),
    api
      .get<StarList<Record<string, unknown>>>('/SProAds/adsList', {
        searchParams: JSON.stringify({ type: 0 }),
        limit: 100,
        page: 1
      })
      .catch(() => null),
    // 推流广告只给非会员看（App pages/tabPage/home.vue:2019 `isvip == 0` 才插）
    api.get<{ code: number; data?: { isvip?: number } }>('/SProUsers/userStatus').catch(() => null)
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
    swiper: (swiper?.code === 1 ? swiper.data : []).filter(p => !!img(p)),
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
    // 未登录时 userStatus 回 code 0，就当非会员（App 里未登录也看不到广告位以外的东西，这里是 0）
    isVip: Number(me?.data?.isvip ?? 0) || 0
  }
})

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
// App homeDataConfig.dataLimits.bottomLoadPageSize = 6（pages/tabPage/home.vue:341）
const PER_PAGE = 6
const hasMore = computed(() => !done.value && (total.value ? all.value.length < total.value : all.value.length >= PER_PAGE))

/**
 * 列表里随机插一条推流广告。
 * App pages/tabPage/home.vue:2015-2045 的做法是：非 VIP、且后台有 type=0 的推流广告时，
 * 取 rand = floor(random * len)，在遍历到第 rand 条之后再 push 一条 isAds=1 的广告。
 * 网页端 SSR 拿不到 localStorage，也不能在渲染期 roll 随机数（会和客户端不一致），
 * 所以整条链路放到 onMounted 里算一次。
 */
type Row = { key: string; post: StarPost; ad?: { img: string; url?: string; name?: string } }
const adIndex = ref(-1)
const isVip = ref(Number(data.value?.isVip ?? 0))

const rows = computed<Row[]>(() => {
  const list = all.value
  const out: Row[] = []
  const ad = pushAds.value[0]
  for (let i = 0; i < list.length; i++) {
    const p = list[i]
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

onMounted(() => {
  // 只有非会员才看得到推流广告（App: isvip == 0 才插）
  if (isVip.value === 0 && pushAds.value.length && all.value.length) {
    adIndex.value = Math.floor(Math.random() * all.value.length)
  }
})

useHead({
  title: 'ViceTable · Table Workshop 的 GTA6 社区',
  meta: [{ name: 'description', content: '罪恶城 GTA6 的玩家社区：开服情报、插件实战、圈子与帖子。' }]
})

async function loadMore() {
  if (busy.value || done.value) return
  busy.value = true
  try {
    const next = page.value + 1
    const real = await api.get<StarList<StarPost>>('/SProForum/postList', {
      searchParams: JSON.stringify({ status: '1' }),
      limit: PER_PAGE,
      page: next,
      order: 'created'
    })
    const got = real?.code === 1 ? real.data : []
    extra.value = [...extra.value, ...got]
    page.value = next
    if (!got.length || (total.value && all.value.length >= total.value)) done.value = true
  } finally {
    busy.value = false
  }
}

function img(p: StarPost): string {
  return postImages(p)[0] || ''
}

function cut(text: string | undefined, n: number): string {
  const s = plainText(text || '')
  return s.length > n ? s.slice(0, n) + '…' : s
}

function stamp(ts?: number) {
  if (!ts) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(ts * 1000))
}
</script>
