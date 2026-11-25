<script setup lang="ts">
import type { StarList, StarPost } from '~/types/starpro'
import { postImages } from '~/composables/usePostMedia'

/**
 * 对齐 App `pages/user/featuredRank.vue`：
 * 周榜/月榜/年榜 + 圈子榜（可切圈子与周期）+ 过滤官方 + 说明弹窗 + 热度值行列表。
 */
const route = useRoute()
const router = useRouter()
const bff = useBff()

const PERIODS = [
  { value: 'week', label: '周榜' },
  { value: 'month', label: '月榜' },
  { value: 'year', label: '年榜' }
] as const

type Period = (typeof PERIODS)[number]['value']
type Mode = 'global' | 'circle'

type RankMeta = {
  period?: string
  periodLabel?: string
  periodKey?: string
  periodStart?: number
  periodEnd?: number
  nextUpdateAt?: number
  computedAt?: number
  updated?: boolean
  reason?: string
}

const fromSection = Number(route.query.section || 0) || 0
// ?mode=circle 供首页「所有圈子」入口用：直接进圈子榜，圈子在下面列全。
const wantsCircle = route.query.mode === 'circle'
const mode = ref<Mode>(fromSection || wantsCircle ? 'circle' : 'global')
const period = ref<Period>((route.query.period as Period) || 'week')
const sectionId = ref<number>(fromSection)
const filterOfficial = ref(false)
const tipOpen = ref(false)
const loading = ref(false)

const posts = ref<StarPost[]>([])
const meta = ref<RankMeta | null>(null)
const page = ref(1)
const limit = computed(() => (filterOfficial.value ? 100 : 20))
const more = ref(true)

const { data: sections } = await useAsyncData('rank-sections', async () => {
  const r = await bff.get<StarList<{ id: number; name: string; parent: number }>>('/api/SProForum/sectionList', {
    limit: 200,
    page: 1,
    searchKey: ''
  })
  return (r?.data ?? []).filter((s) => String(s.parent) !== '0')
})

const circles = computed(() => sections.value ?? [])
const currentCircle = computed(() => circles.value.find((c) => c.id === sectionId.value) || null)

async function fetchRank(reset = true) {
  if (loading.value) return
  loading.value = true
  if (reset) {
    page.value = 1
    posts.value = []
    more.value = true
  }
  const q: Record<string, string | number> = { period: period.value, limit: limit.value, page: page.value }
  if (mode.value === 'circle' && sectionId.value) q.section = sectionId.value
  const r = await bff.get<StarList<StarPost> & { rankMeta?: RankMeta }>('/api/SProForum/featuredRankList', q)
  loading.value = false
  if (r?.code !== 1) {
    more.value = false
    return
  }
  meta.value = r.rankMeta ?? null
  const list = r.data ?? []
  if (list.length) {
    const seen = new Set(posts.value.map((p) => p.id))
    posts.value = reset ? list : posts.value.concat(list.filter((p) => !seen.has(p.id)))
    more.value = list.length >= limit.value
    if (!reset) page.value += 1
  } else {
    more.value = false
  }
}

// 首页「所有圈子」进来时带 ?mode=circle 但没指定圈子：默认落到第一个圈子，
// 这样圈子榜不会退化成全站榜（App goAllSection 跳的 /pages/forum/section 是圈子列表页，
// 网页端没有这一页，用圈子榜的圈子列表顶替）。
if (mode.value === 'circle' && !sectionId.value) sectionId.value = circles.value[0]?.id || 0

await fetchRank(true)

const shown = computed(() =>
  filterOfficial.value
    ? posts.value.filter((p) => (p.userJson?.groupKey || '') !== 'administrator')
    : posts.value
)

const ready = computed(() => meta.value?.updated !== false)
const metaLine = computed(() => {
  const m = meta.value
  if (!m) return ''
  if (m.periodLabel && m.updated) return m.periodLabel
  return m.periodLabel || ''
})
const waitLine = computed(() => {
  const m = meta.value
  if (!m || m.updated !== false) return ''
  if (m.nextUpdateAt) {
    const t = new Date(m.nextUpdateAt * 1000).toLocaleString('zh-CN', {
      timeZone: 'Asia/Shanghai',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    })
    return `预计 ${t} 更新${m.periodLabel ? ' ' + m.periodLabel : ''} 数据`
  }
  return '榜单统计中，请稍后再来'
})
const computedLine = computed(() => {
  const m = meta.value
  if (!m?.updated || !m.computedAt) return ''
  const t = new Date(m.computedAt * 1000).toLocaleString('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
  return `更新于 ${t}`
})

const tipLines = computed(() => {
  const lines = [
    '统计周期内曾处于精选状态的作品热度，排除本板块置顶帖。',
    '周榜每周一 0:00 更新（上周一至上周日）；月榜每月 1 日 0:00 更新（上月）；年榜每年 1 月 1 日 0:00 更新（去年）。',
    '「圈子榜」只看单个圈子的精选榜，右侧可以切圈子和周期。'
  ]
  const m = meta.value
  if (m?.nextUpdateAt) {
    const t = new Date(m.nextUpdateAt * 1000).toLocaleString('zh-CN', {
      timeZone: 'Asia/Shanghai',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    })
    lines.push(`下次更新时间：${t}`)
  }
  return lines
})

function pickPeriod(p: Period) {
  if (mode.value === 'global' && p === period.value) return
  mode.value = 'global'
  period.value = p
  fetchRank(true)
}

function pickCircle(id: number) {
  mode.value = 'circle'
  sectionId.value = id
  fetchRank(true)
}

async function toggleOfficial() {
  filterOfficial.value = !filterOfficial.value
  await fetchRank(true)
}

function heat(n?: number) {
  const v = Number(n)
  if (!Number.isFinite(v)) return '0.0'
  if (v >= 10000) return (v / 10000).toFixed(1) + 'w'
  if (v >= 1000) return (v / 1000).toFixed(1) + 'k'
  return v.toFixed(1)
}

function cover(p: StarPost) {
  return postImages(p)[0] || (p as unknown as { videoPoster?: string }).videoPoster || ''
}

function author(p: StarPost) {
  return p.userJson?.screenName || p.userJson?.name || '用户'
}

function watchPeriod(v: string) {
  router.replace({ query: { ...route.query, period: v } })
}
</script>

<template>
  <main>
    <section class="rank">
      <div class="container rank__inner">
        <p class="crumb"><a href="/">首页</a> / <a href="/#circles">圈子</a> / 榜单</p>
        <p v-if="metaLine" class="rank__period">{{ metaLine }}</p>
        <h1>精选排行榜</h1>
        <p class="lead rank__lead">
          按精选与互动算出来的热度，每周重排一次。<template v-if="computedLine">{{ computedLine }}。</template>
        </p>

        <div class="rank__acts">
          <button class="pill pill--quiet nowrap" type="button" @click="tipOpen = true">榜怎么算</button>
          <button
            class="pill nowrap"
            :class="filterOfficial ? 'pill--fill' : 'pill--quiet'"
            type="button"
            @click="toggleOfficial"
          >
            过滤官方
          </button>
          <a v-if="mode === 'circle' && sectionId" class="pill pill--quiet nowrap" :href="`/section/${sectionId}`">
            回到圈子
          </a>
        </div>
      </div>
    </section>

    <section class="section section--feed rank-feed">
      <div class="container">
        <div class="rank-bar">
          <div class="rank-bar__tabs">
            <button
              v-for="p in PERIODS"
              :key="p.value"
              class="rank-bar__btn"
              :class="mode === 'global' && period === p.value ? 'is-on' : ''"
              type="button"
              @click="pickPeriod(p.value)"
            >
              {{ p.label }}
            </button>
            <button
              class="rank-bar__btn"
              :class="mode === 'circle' ? 'is-on' : ''"
              type="button"
              @click="circles.length && pickCircle(sectionId || circles[0].id)"
            >
              圈子榜
            </button>
          </div>
          <div v-if="mode === 'circle'" class="rank-bar__picks">
            <a
              v-for="c in circles"
              :key="'c' + c.id"
              class="rank-chip"
              :class="sectionId === c.id ? 'is-on' : ''"
              :href="`/rank?period=${period}&section=${c.id}`"
              @click.prevent="pickCircle(c.id); watchPeriod(period)"
            >
              {{ c.name }}
            </a>
          </div>
        </div>

        <p v-if="waitLine" class="rank-wait">{{ waitLine }}</p>

        <div v-if="shown.length" class="rank-rows">
          <a v-for="(p, i) in shown" :key="'rr' + p.id" class="rr" :href="`/post/${p.id}`">
            <span class="rr__no num" :class="i < 3 ? 'rr__no--top' : ''">{{ i + 1 }}</span>
            <span v-if="cover(p)" class="rr__shot">
              <img :src="cover(p)" :alt="p.title" loading="lazy" />
            </span>
            <span class="rr__body">
              <span class="rr__title">{{ p.title || '无标题' }}</span>
              <span class="rr__meta">
                <span>{{ author(p) }}</span>
                <template v-if="p.sectionJson?.name">
                  <span class="rr__dot">·</span>
                  <span>{{ p.sectionJson.name }}</span>
                </template>
              </span>
            </span>
            <span class="rr__heat num">
              {{ heat((p as unknown as { heatScore?: number }).heatScore) }}
              <span class="rr__fire">▲</span>
            </span>
          </a>
        </div>

        <div v-else-if="!loading" class="empty--panel">
          <p>{{ ready ? '暂无榜单数据。' : waitLine || '榜单统计中，请稍后再来。' }}</p>
          <a class="pill pill--quiet nowrap" href="/">先去首页看看</a>
        </div>

        <p v-if="loading" class="rank-loading">正在取榜…</p>
        <p v-if="shown.length && more && !loading" class="more-row">
          <button class="pill" type="button" @click="fetchRank(false)">加载更多</button>
        </p>
      </div>
    </section>

    <div v-if="tipOpen" class="modal" role="dialog" aria-modal="true" aria-label="榜怎么算">
      <div class="modal__card">
        <h2 class="modal__title">精选排行榜</h2>
        <ul class="modal__list">
          <li v-for="(line, i) in tipLines" :key="'t' + i">{{ line }}</li>
        </ul>
        <button class="pill pill--fill nowrap" type="button" @click="tipOpen = false">知道了</button>
      </div>
    </div>
  </main>
</template>