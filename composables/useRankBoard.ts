import type { StarList, StarPost } from '~/types/starpro'
import { shanghaiMinute } from '~/utils/time'

/**
 * 榜单页的数据与状态。视图在 pages/rank/index.vue（`/rank`）。
 * 对齐 App `pages/user/featuredRank.vue`：
 * 周榜/月榜/年榜 + 圈子榜（可切圈子与周期）+ 过滤官方 + 说明弹窗 + 热度值行列表。
 */
export const RANK_PERIODS = [
  { value: 'week', label: '周榜' },
  { value: 'month', label: '月榜' },
  { value: 'year', label: '年榜' }
] as const

type RankPeriod = (typeof RANK_PERIODS)[number]['value']
type RankMode = 'global' | 'circle'

interface RankMeta {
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

export async function useRankBoard() {
  const route = useRoute()
  const router = useRouter()
  const bff = useBff()

  const fromSection = Number(route.query.section || 0) || 0
  // ?section=x 从圈子页进来（App enteredFromSection）：这一趟就是圈子榜，切周期不脱离圈子。
  const lockedSection = fromSection > 0
  // ?mode=circle 供首页「所有圈子」入口用：直接进圈子榜，圈子在下面列全。
  const wantsCircle = route.query.mode === 'circle'
  const mode = ref<RankMode>(fromSection || wantsCircle ? 'circle' : 'global')
  const period = ref<RankPeriod>((route.query.period as RankPeriod) || 'week')
  const sectionId = ref<number>(fromSection)
  const filterOfficial = ref(false)
  const tipOpen = ref(false)
  const loading = ref(false)
  const note = ref('')

  const posts = ref<StarPost[]>([])
  const meta = ref<RankMeta | null>(null)
  const page = ref(1)
  const limit = computed(() => (filterOfficial.value ? 100 : 20))
  const more = ref(true)

  const { data: sections } = await useAsyncData('rank-sections', async () => {
    const r = await bff.get<StarList<{ id: number; name: string; parent: number }>>('/SProForum/sectionList', {
      limit: 200,
      page: 1,
      searchKey: ''
    })
    return (r?.data ?? []).filter(s => String(s.parent) !== '0')
  })

  const circles = computed(() => sections.value ?? [])

  /** 每次请求领一个号：只有最新那次的结果落地，切周期/切圈子连点不会被旧响应覆盖 */
  let seq = 0

  async function fetchRank(reset = true) {
    const mine = ++seq
    loading.value = true
    note.value = ''
    const target = reset ? 1 : page.value + 1
    if (reset) {
      page.value = 1
      posts.value = []
      more.value = true
    }
    const q: Record<string, string | number> = { period: period.value, limit: limit.value, page: target }
    if (mode.value === 'circle' && sectionId.value) q.section = sectionId.value
    const r = await bff.get<StarList<StarPost> & { rankMeta?: RankMeta }>('/SProForum/featuredRankList', q)
    if (mine !== seq) return
    loading.value = false
    if (r?.code !== 1) {
      more.value = false
      note.value = r?.msg || '榜单没取回来，稍后再试'
      return
    }
    meta.value = r.rankMeta ?? null
    const list = r.data ?? []
    if (list.length) {
      const seen = new Set(posts.value.map(p => p.id))
      posts.value = reset ? list : posts.value.concat(list.filter(p => !seen.has(p.id)))
      more.value = list.length >= limit.value
      page.value = target
    } else {
      more.value = false
    }
  }

  // 首页「所有圈子」进来时带 ?mode=circle 但没指定圈子：默认落到第一个圈子，
  // 这样圈子榜不会退化成全站榜（App goAllSection 跳的 /pages/forum/section 是圈子列表页，
  // 网页端没有这一页，用圈子榜的圈子列表顶替）。
  if (mode.value === 'circle' && !sectionId.value) sectionId.value = circles.value[0]?.id || 0

  syncQuery()
  await fetchRank(true)

  const shown = computed(() =>
    filterOfficial.value ? posts.value.filter(p => (p.userJson?.groupKey || '') !== 'administrator') : posts.value
  )

  const ready = computed(() => meta.value?.updated !== false)
  const metaLine = computed(() => meta.value?.periodLabel || '')
  const waitLine = computed(() => {
    const m = meta.value
    if (!m || m.updated !== false) return ''
    if (m.nextUpdateAt) return `预计 ${shanghaiMinute(m.nextUpdateAt)} 更新${m.periodLabel ? ' ' + m.periodLabel : ''} 数据`
    return '榜单统计中，请稍后再来'
  })
  const computedLine = computed(() => {
    const m = meta.value
    if (!m?.updated || !m.computedAt) return ''
    return `更新于 ${shanghaiMinute(m.computedAt)}`
  })

  /** 榜单节奏条：本期 / 上次统计 / 下次更新，值来自 rankMeta */
  const schedule = computed(() => {
    const m = meta.value
    return [
      { k: '本期', v: m?.periodLabel || '待统计' },
      { k: '上次统计', v: m?.computedAt ? shanghaiMinute(m.computedAt) : '待统计' },
      { k: '下次更新', v: m?.nextUpdateAt ? shanghaiMinute(m.nextUpdateAt) : '每周一 0:00' }
    ]
  })

  const tipLines = computed(() => {
    const lines = [
      '统计周期内曾处于精选状态的作品热度，排除本板块置顶帖。',
      '周榜每周一 0:00 更新（上周一至上周日）；月榜每月 1 日 0:00 更新（上月）；年榜每年 1 月 1 日 0:00 更新（去年）。',
      '「圈子榜」只看单个圈子的精选榜，右侧可以切圈子和周期。'
    ]
    const m = meta.value
    if (m?.nextUpdateAt) lines.push(`下次更新时间：${shanghaiMinute(m.nextUpdateAt)}`)
    return lines
  })

  function syncQuery() {
    if (import.meta.server) return
    const q: Record<string, string> = {}
    for (const [k, v] of Object.entries(route.query)) {
      if (typeof v === 'string') q[k] = v
    }
    q.period = period.value
    if (mode.value === 'circle' && sectionId.value) {
      q.mode = 'circle'
      q.section = String(sectionId.value)
    } else {
      delete q.mode
      delete q.section
    }
    void router.replace({ query: q })
  }

  function pickPeriod(p: RankPeriod) {
    if (p === period.value) return
    period.value = p
    syncQuery()
    void fetchRank(true)
  }

  function pickCircle(id: number) {
    if (!id) return
    const changed = mode.value !== 'circle' || sectionId.value !== id
    mode.value = 'circle'
    sectionId.value = id
    syncQuery()
    if (changed) void fetchRank(true)
  }

  /** 全站榜 / 圈子榜是两个并列视图；从圈子页进来的这一趟不提供全站切换。 */
  function pickMode(next: RankMode) {
    if (lockedSection) return
    if (next === 'global') {
      if (mode.value === 'global') return
      mode.value = 'global'
      syncQuery()
      void fetchRank(true)
      return
    }
    pickCircle(sectionId.value || circles.value[0]?.id || 0)
  }

  /** 名次：过滤官方或圈子榜按当前列表序号；全站榜优先用接口的 rankNo（并列名次相同，对齐 App getRankNo） */
  function rankNoOf(p: StarPost, index: number) {
    if (filterOfficial.value || (mode.value === 'circle' && sectionId.value)) return index + 1
    const n = Number(p.rankNo)
    return Number.isFinite(n) && n > 0 ? n : index + 1
  }

  async function toggleOfficial() {
    if (loading.value) return
    filterOfficial.value = !filterOfficial.value
    await fetchRank(true)
  }

  /** 浏览器前进/后退改 URL 时列表要跟着走（URL 是状态的唯一镜像） */
  watch(
    () => [route.query.period, route.query.section, route.query.mode] as const,
    ([rawPeriod, rawSection, rawMode]) => {
      const nextPeriod = RANK_PERIODS.find(p => p.value === rawPeriod)?.value
      const nextSection = Number(rawSection || 0) || 0
      const nextCircle = rawMode === 'circle' || nextSection > 0
      let changed = false

      if (nextPeriod && nextPeriod !== period.value) {
        period.value = nextPeriod
        changed = true
      }
      if (nextCircle) {
        if (mode.value !== 'circle') {
          mode.value = 'circle'
          changed = true
        }
        const section = nextSection || circles.value[0]?.id || 0
        if (section && section !== sectionId.value) {
          sectionId.value = section
          changed = true
        }
      } else if (mode.value !== 'global') {
        mode.value = 'global'
        changed = true
      }

      if (changed) void fetchRank(true)
    }
  )

  // 交回 refs（不是 reactive）：页面解构后用 ref 才能保住响应性，模板里自动解包。
  return {
    mode,
    period,
    sectionId,
    lockedSection,
    filterOfficial,
    tipOpen,
    loading,
    note,
    posts,
    more,
    circles,
    shown,
    ready,
    metaLine,
    waitLine,
    computedLine,
    tipLines,
    schedule,
    rankNoOf,
    fetchRank,
    pickPeriod,
    pickCircle,
    pickMode,
    toggleOfficial
  }
}
