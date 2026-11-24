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

    <section v-if="swiper.length" class="band" aria-label="轮播">
      <div class="container">
        <div class="rail rail--slides">
          <a v-for="p in swiper" :key="'s' + p.id" class="slide" :href="`/post/${p.id}`">
            <img v-if="img(p)" :src="img(p)" :alt="p.title" loading="lazy" />
            <span class="slide__cap">{{ cut(p.title, 40) }}</span>
          </a>
        </div>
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
          <PostCard v-for="p in all" :key="'l' + p.id" :post="p" />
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

const api = useStarApi()

const list = (order: string, limit: number, extra: Record<string, string> = {}) =>
  api.get<StarList<StarPost>>('/SProForum/postList', {
    searchParams: JSON.stringify({ status: '1', ...extra }),
    limit,
    page: 1,
    ...(order ? { order } : {})
  })

const { data } = await useAsyncData('home', async () => {
  const [swiper, top, grid, hot, recent, sect, allSect, latest] = await Promise.all([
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
    api.get<StarList<StarSection>>('/SProForum/sectionList', { limit: 20, page: 1 }),
    list('created', 10)
  ])

  const rec = (sect?.code === 1 ? sect.data : []) || []
  const allSec = (allSect?.code === 1 ? allSect.data : []) || []
  const seenSec = new Set<number>()
  const sections = [...rec, ...allSec].filter(s => {
    if (!s || seenSec.has(s.id)) return false
    seenSec.add(s.id)
    return true
  }).slice(0, 8)
  return {
    swiper: (swiper?.code === 1 ? swiper.data : []).filter(p => !!img(p)),
    top: top?.code === 1 ? top.data : [],
    grid: grid?.code === 1 ? grid.data : [],
    hot: hot?.code === 1 ? hot.data : [],
    recent: recent?.code === 1 ? recent.data : [],
    sections,
    latest: latest?.code === 1 ? latest.data : []
  }
})

const swiper = computed(() => data.value?.swiper ?? [])
const top = computed(() => data.value?.top ?? [])
const grid = computed(() => data.value?.grid ?? [])
const hot = computed(() => data.value?.hot ?? [])
const recent = computed(() => data.value?.recent ?? [])
const sections = computed(() => data.value?.sections ?? [])

const page = ref(1)
const extra = ref<StarPost[]>([])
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
const hasMore = computed(() => !done.value && all.value.length >= 10)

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
      limit: 10,
      page: next,
      order: 'created'
    })
    const got = real?.code === 1 ? real.data : []
    if (got.length < 10) done.value = true
    extra.value = [...extra.value, ...got]
    page.value = next
  } finally {
    busy.value = false
  }
}

function img(p: StarPost): string {
  const raw = p?.images as unknown
  if (!raw) return ''
  if (Array.isArray(raw)) return String(raw[0] || '')
  const s = String(raw).trim()
  return s.split(/\s+/)[0] || ''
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
