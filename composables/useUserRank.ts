import type { StarRankMeta, StarRankUser } from '~/types/starpro'
import { clipText, firstGlyph } from '~/utils/text'
import { shanghaiFull } from '~/utils/time'

/**
 * 用户排行榜（`/rank/users`）。对齐 App `pages/user/rank.vue`：
 * 七个 tab（推荐/活跃/创作/评论/粉丝/资产/封神）、活跃榜的五个周期、`rankMeta` 的周期条与「统计中」空态。
 * 数据是 `SProUsers/userList` 的 GET（App `getRankList` 同参数）；资产/封神等 tab 由服务端判权限，
 * 取不到就把上游那句 `msg` 原样显示，不自己编空榜。
 */
export const USER_RANK_TABS = [
  { key: 'recommend', order: 'recommend', name: '推荐' },
  { key: 'active', order: 'active', name: '活跃' },
  { key: 'posts', order: 'posts', name: '创作' },
  { key: 'comments', order: 'comment', name: '评论' },
  { key: 'fans', order: 'fans', name: '粉丝' },
  { key: 'assets', order: 'assets', name: '资产' },
  { key: 'bantime', order: 'bantime', name: '封神' }
] as const

/** 活跃榜周期；「近七天」在 App 里只给 administrator */
export const USER_RANK_PERIODS = [
  { value: 'day', label: '昨日', adminOnly: false },
  { value: 'last7', label: '近七天', adminOnly: true },
  { value: 'week', label: '周榜', adminOnly: false },
  { value: 'month', label: '月榜', adminOnly: false },
  { value: 'year', label: '年榜', adminOnly: false }
] as const

export type UserRankTabKey = (typeof USER_RANK_TABS)[number]['key']
export type UserRankPeriod = (typeof USER_RANK_PERIODS)[number]['value']

const LIMIT = 20

interface UserListPayload {
  code?: number
  msg?: string
  data?: StarRankUser[]
  rankMeta?: StarRankMeta
}

/** App `RANK_TIP_MAP` 的两段原文 */
const RANK_TIP_MAP = {
  recommend: [
    '根据内容质量、作品互动、认证、粉丝等综合评选推荐用户。（高质量内容与真实互动权重最高）',
    '榜单每日 00:00 更新（统计至昨日 23:59:59），封禁用户不参与排名。'
  ],
  active: [
    '根据发帖/评论、动态、在线时长及各种主动互动行为综合评选活跃用户。（高质量互动权重最高，低质刷帖刷评论权重最低）',
    '日/周/月/年榜按固定周期于每日或周期首日 00:00 更新上一个周期榜单，封禁用户不参与排名。'
  ]
} as const

export async function useUserRank() {
  const route = useRoute()
  const router = useRouter()
  const bff = useBff()
  const auth = useAuth()
  const { currencyName } = useAppInfo()

  const isAdministrator = computed(() => String(auth.user?.groupKey || '') === 'administrator')
  const periodOptions = computed(() => USER_RANK_PERIODS.filter(p => !p.adminOnly || isAdministrator.value))

  function tabOfOrder(order: unknown): UserRankTabKey {
    return USER_RANK_TABS.find(t => t.order === String(order))?.key ?? 'recommend'
  }
  function allowedPeriod(raw: unknown): UserRankPeriod {
    return periodOptions.value.find(p => p.value === String(raw))?.value ?? 'day'
  }

  const tabKey = ref<UserRankTabKey>(tabOfOrder(route.query.order))
  const period = ref<UserRankPeriod>(allowedPeriod(route.query.activePeriod))
  const rows = ref<StarRankUser[]>([])
  const meta = ref<StarRankMeta | null>(null)
  const page = ref(1)
  const more = ref(false)
  const loading = ref(false)
  const note = ref('')
  const tipOpen = ref(false)

  const currentTab = computed(() => USER_RANK_TABS.find(t => t.key === tabKey.value) ?? USER_RANK_TABS[0])
  const orderCur = computed(() => currentTab.value.order)
  /** 只有推荐与活跃榜带 `rankMeta`（App `isRankSnapshot`） */
  const isSnapshot = computed(() => orderCur.value === 'recommend' || orderCur.value === 'active')
  const periodLabel = computed(() => periodOptions.value.find(p => p.value === period.value)?.label ?? '昨日')
  const metaLine = computed(() => (isSnapshot.value ? String(meta.value?.periodLabel || '') : ''))

  const waitLine = computed(() => {
    const m = meta.value
    if (!isSnapshot.value || !m || m.updated !== false) return ''
    // 周期已过但上游还没算完时，nextUpdateAt 会留在过去；那种时间点了没有意义，只说在统计
    const stale = !m.nextUpdateAt || Number(m.nextUpdateAt) * 1000 <= Date.now()
    if (stale) return '榜单统计中，请稍后再来'
    const at = shanghaiFull(Number(m.nextUpdateAt))
    return m.periodLabel ? `预计 ${at} 更新 ${m.periodLabel} 数据` : `预计 ${at} 更新`
  })

  const readyText = computed(() => {
    const m = meta.value
    if (!isSnapshot.value || !m?.updated || !m.computedAt) return ''
    return `更新于 ${shanghaiFull(m.computedAt)}`
  })

  const emptyText = computed(() => {
    if (isSnapshot.value && meta.value && meta.value.updated === false) {
      return waitLine.value || '榜单统计中，请稍后再来'
    }
    return '暂无榜单数据'
  })

  const tipTitle = computed(() => {
    if (orderCur.value === 'recommend') return '推荐榜'
    if (orderCur.value === 'active') return '活跃榜 · ' + periodLabel.value
    return ''
  })

  const tipLines = computed(() => {
    const lines: string[] = orderCur.value === 'recommend'
      ? [...RANK_TIP_MAP.recommend]
      : orderCur.value === 'active'
        ? [...RANK_TIP_MAP.active]
        : []
    if (meta.value?.nextUpdateAt && Number(meta.value.nextUpdateAt) * 1000 > Date.now()) {
      lines.push(`下次更新时间：${shanghaiFull(Number(meta.value.nextUpdateAt))}`)
    }
    return lines
  })

  /** 切 tab/周期连点：只认最后一趟的响应（同 useRankBoard） */
  let seq = 0

  async function fetchRank(reset = true) {
    const mine = ++seq
    const target = reset ? 1 : page.value + 1
    if (reset) {
      page.value = 1
      rows.value = []
      more.value = true
      meta.value = null
    }
    loading.value = true
    note.value = ''
    const q: Record<string, string | number> = {
      searchParams: '',
      limit: LIMIT,
      page: target,
      searchKey: '',
      order: orderCur.value
    }
    if (orderCur.value === 'active') q.activePeriod = period.value
    const res = await bff.get<UserListPayload>('/SProUsers/userList', q)
    if (mine !== seq) return
    loading.value = false
    if (Number(res?.code) !== 1) {
      note.value = res?.msg || '榜单没取到，稍后再试'
      more.value = false
      return
    }
    const list = Array.isArray(res?.data) ? res.data : []
    meta.value = isSnapshot.value && res?.rankMeta ? res.rankMeta : null
    rows.value = target === 1 ? list : rows.value.concat(list)
    page.value = target
    more.value = list.length >= LIMIT
  }

  function syncQuery() {
    const q: Record<string, string> = {}
    if (orderCur.value !== 'recommend') q.order = orderCur.value
    if (orderCur.value === 'active') q.activePeriod = period.value
    void router.replace({ query: q })
  }

  function pickTab(key: UserRankTabKey) {
    if (loading.value || tabKey.value === key) return
    tabKey.value = key
    meta.value = null
    void syncQuery()
    void fetchRank(true)
  }

  function pickPeriod(value: UserRankPeriod) {
    if (loading.value || period.value === value) return
    period.value = value
    void syncQuery()
    void fetchRank(true)
  }

  function loadMore() {
    if (loading.value || !more.value) return
    void fetchRank(false)
  }

  // 浏览器前进/后退改 URL：tab 与周期跟着走
  watch(
    () => [route.query.order, route.query.activePeriod] as const,
    ([rawOrder, rawPeriod]) => {
      const nextTab = tabOfOrder(rawOrder)
      const nextPeriod = allowedPeriod(rawPeriod)
      let changed = false
      if (nextTab !== tabKey.value) {
        tabKey.value = nextTab
        changed = true
      }
      if (nextTab === 'active' && nextPeriod !== period.value) {
        period.value = nextPeriod
        changed = true
      }
      if (changed) void fetchRank(true)
    }
  )

  /** 名次：接口给了 rankNo 就用它（并列同名次），没给就按当前页序号（App `getRankNo`） */
  function rankNoOf(user: StarRankUser, index: number) {
    const n = Number(user.rankNo)
    return user.rankNo != null && user.rankNo !== '' && Number.isFinite(n) ? n : index + 1
  }

  function displayName(user: StarRankUser): string {
    return String(user.screenName || user.name || '用户')
  }

  function initialOf(user: StarRankUser): string {
    return firstGlyph(displayName(user), '用').toUpperCase()
  }

  function isVip(user: StarRankUser): boolean {
    return Number(user.isvip || 0) > 0
  }

  /** 简介：单行化后按 24 字截断（App `clipIntro(introduce, 24, '')`） */
  function subTextOf(user: StarRankUser): string {
    if (orderCur.value === 'bantime' && (user.isBanPermanent === 1 || user.isBanPermanent === true)) {
      return '永久封禁用户'
    }
    const clean = String(user.introduce ?? '').replace(/[\r\n\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim()
    return clipText(clean, 24, '……')
  }

  /** 万/千缩写，保留一位小数（App `formatNumber`） */
  function formatNumber(value: unknown): string {
    const n = Number(value) || 0
    if (n >= 10000) return (n / 10000).toFixed(1) + 'w'
    if (n >= 1000) return (n / 1000).toFixed(1) + 'k'
    return String(n)
  }

  /** 热度/活跃值：总是带一位小数，千位缩写（App `formatHeatScore`） */
  function formatHeat(value: unknown): string {
    const n = Number(value)
    if (Number.isNaN(n)) return '0.0'
    if (n >= 10000) return (n / 10000).toFixed(1) + 'w'
    if (n >= 1000) return (n / 1000).toFixed(1) + 'k'
    return n.toFixed(1)
  }

  function banText(ts: unknown, permanent: unknown): string {
    if (permanent === 1 || permanent === true) return '永久封禁'
    if (!ts) return '封禁中'
    const d = new Date(Number(ts) * 1000)
    const m = ('0' + (d.getMonth() + 1)).slice(-2)
    const day = ('0' + d.getDate()).slice(-2)
    return `至 ${d.getFullYear()}-${m}-${day}`
  }

  /** 主数值：推荐/活跃是热度（配火苗），其余各榜一个带单位的计数（App `getScoreMain`） */
  function scoreMainOf(user: StarRankUser): string {
    if (orderCur.value === 'recommend') return formatHeat(user.recommendScore)
    if (orderCur.value === 'active') return formatHeat(user.activeScore)
    if (orderCur.value === 'assets') return formatNumber(user.assets) + ' ' + currencyName.value
    if (orderCur.value === 'fans') return formatNumber(user.fanCount) + ' 粉丝'
    if (orderCur.value === 'posts') return formatNumber(user.postCount) + ' 帖子'
    if (orderCur.value === 'comment') return formatNumber(user.commentCount) + ' 评论'
    if (orderCur.value === 'bantime') return banText(user.bantime, user.isBanPermanent)
    return ''
  }

  /** 副数值只有推荐榜给（粉丝数）；接口没这个键就不显示（App `getScoreSub`） */
  function scoreSubOf(user: StarRankUser): string {
    if (orderCur.value === 'recommend' && user.fanCount != null) return formatNumber(user.fanCount) + ' 粉丝'
    return ''
  }

  await fetchRank(true)

  return {
    tabKey,
    period,
    periodLabel,
    periodOptions,
    currentTab,
    orderCur,
    isSnapshot,
    rows,
    metaLine,
    waitLine,
    readyText,
    emptyText,
    tipOpen,
    tipTitle,
    tipLines,
    loading,
    note,
    more,
    fetchRank,
    loadMore,
    pickTab,
    pickPeriod,
    rankNoOf,
    displayName,
    initialOf,
    isVip,
    subTextOf,
    scoreMainOf,
    scoreSubOf
  }
}