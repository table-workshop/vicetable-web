/**
 * 我的邀请：`invite/myCode`（邀请码/开关/是否已填码/权益）+ `invite/stats` + `invite/list`，
 * 填码奖励与「计入任务」名单取自 `task/list` 的 `invite_code_fill`。
 * 判定与文案照 App `pages/user/invite.vue`（1062 行）：applyFillState / submitFill / claimFillTask。
 */
import type {
  StarInviteBenefit,
  StarInviteBenefits,
  StarInviteUser,
  StarTask,
  StarTaskGroup
} from '~/types/starpro'
import { stampDate } from '~/utils/formatApp'
import { taskKeyLabel } from '~/utils/taskKeys'

const INVITE_PAGE_SIZE = 20
const FILL_TASK_KEY = 'invite_code_fill'

interface InviteCodeData {
  code?: string
  enabled?: boolean | number
  filled?: boolean | number | string
  benefits?: StarInviteBenefits
}

interface InviteStats {
  inviteCount?: number
  count?: number
  benefits?: StarInviteBenefits
}

interface TaskListData {
  groups?: StarTaskGroup[]
}

interface FillResult {
  claimMode?: string
  claimable?: boolean
  status?: string
}

type InviteListRaw =
  | StarInviteUser[]
  | { list?: StarInviteUser[]; records?: StarInviteUser[]; total?: number }

/** 邀请记录一行：`at` 是建立邀请关系的时间，不是对方注册时间 */
interface InviteRow {
  user: StarInviteUser
  at: string
}

/** `invite/myCode` 的 filled 可能是 true / 1 / '1' */
function truthy(v: boolean | number | string | undefined): boolean {
  return v === true || v === 1 || v === '1'
}

/** 邀请记录时间：App 用 `created || bindTime || time`，数字/数字字符串按秒（>1e12 视为毫秒） */
function inviteAt(user: StarInviteUser): string {
  const raw = user.created || user.bindTime || user.time
  if (raw == null) return ''
  const n = Number(raw)
  if (!Number.isFinite(n) || n <= 0) return ''
  return stampDate(n > 1e12 ? Math.floor(n / 1000) : n)
}

export function useInvite() {
  const auth = useAuth()
  const bff = useBff()
  const feedback = useFeedback()
  const { app, currencyName } = useAppInfo()

  const code = ref('')
  const enabled = ref(true)
  const loaded = ref(false)
  const count = ref(-1)
  const note = ref('')
  const filled = ref(false)
  const benefits = ref<StarInviteBenefits | null>(null)
  const fillTask = ref<StarTask | null>(null)
  const titles = ref<Map<string, string>>(new Map())
  const busyFill = ref(false)
  const busyClaim = ref(false)

  const assetsName = computed(() => String(app.value?.assetsname || '').trim() || currencyName.value)

  const list = usePagedList<InviteRow>({
    key: () => Number(auth.user?.uid || 0),
    enabled: () => Boolean(auth.logged) && enabled.value,
    pageSize: INVITE_PAGE_SIZE,
    fetch: async (page) => {
      const res = await bff.get<{ code: number; msg?: string; data?: InviteListRaw }>('/invite/list', {
        page,
        limit: INVITE_PAGE_SIZE
      })
      if (res?.code !== 1) return { rows: [], msg: res?.msg || '邀请记录没取回来' }
      const raw = res.data
      const rows = Array.isArray(raw) ? raw : raw?.list || raw?.records || []
      // App 同样优先用列表接口的 total 校正「共 N 人」（stats 偶尔缺计数）
      if (!Array.isArray(raw) && raw?.total != null) count.value = Number(raw.total)
      return {
        rows: rows.map((user) => ({
          user: { ...user, avatar: user.avatar || user.userAvatar || '' },
          at: inviteAt(user)
        }))
      }
    }
  })

  /** 填码区副标题：auto 自动到账 / manual 绑定后可领 */
  const fillMode = computed(() => String(fillTask.value?.claimMode || '').toLowerCase())
  const fillChips = computed(() =>
    rewardChips(fillTask.value, assetsName.value).map((text) => `填写可得 ${text}`)
  )
  const fillTip = computed(() => String(fillTask.value?.description || '').trim())
  const fillClaimable = computed(
    () =>
      fillMode.value === 'manual' &&
      (taskStatusOf(fillTask.value) === 'claimable' || claimableCountOf(fillTask.value) > 0)
  )
  /** 已填码：接口 filled 优先，任务侧终态/可领/已领也算 */
  const fillDone = computed(
    () => filled.value || isInviteFillDone(fillTask.value) || fillClaimable.value
  )
  const canFill = computed(() => enabled.value && !fillDone.value)

  const inviteLimitTip = computed(() => {
    if (!isInviteTask(fillTask.value)) return ''
    if (isInviteUnlimited(fillTask.value)) return '邀请人数无限制'
    const max = Number(fillTask.value?.maxPerPeriod ?? fillTask.value?.max) || 0
    return max > 0 ? `每人最多成功邀请 ${max} 人` : ''
  })

  const statsText = computed(() => (count.value >= 0 ? `已邀请 ${count.value} 人` : ''))

  /** 权益说明里的「货币」按站点资产名替换（App formatBenefitText） */
  function benefitText(text?: string | null): string {
    if (text == null || text === '') return ''
    return String(text).split('货币').join(assetsName.value || '积分')
  }

  const benefitItems = computed(() =>
    (benefits.value?.items || []).filter(
      (item): item is StarInviteBenefit => Boolean(item) && (item.enabled === true || item.enabled === 1)
    )
  )
  const benefitsIntro = computed(() => benefitText(benefits.value?.pageDescription))
  const showBenefits = computed(() => Boolean(benefitsIntro.value) || benefitItems.value.length > 0)

  /** 活跃奖励条目自带 taskKeys，缺省回落到 benefits.activityReward.taskKeys */
  function activityKeysOf(item?: StarInviteBenefit | null): string[] {
    if (!item || item.key !== 'activityReward') return []
    const own = (item.taskKeys || []).filter(Boolean)
    if (own.length) return own
    return (benefits.value?.activityReward?.taskKeys || []).filter(Boolean)
  }

  function activityTaskNames(item?: StarInviteBenefit | null): string[] {
    return activityKeysOf(item)
      .map((key) => taskKeyLabel(key, titles.value))
      .filter(Boolean)
  }

  function isActivityBenefit(item?: StarInviteBenefit | null): boolean {
    return Boolean(item?.key === 'activityReward' && activityKeysOf(item).length)
  }

  /** 取码/开关 → 统计 → 任务元数据（填码奖励 + 任务名）→ 邀请记录 */
  async function load() {
    if (!auth.logged) {
      loaded.value = true
      return
    }
    const [mine, stats, tasks] = await Promise.all([
      bff.get<{ code: number; msg?: string; data?: InviteCodeData }>('/invite/myCode', {}),
      bff.get<{ code: number; data?: InviteStats }>('/invite/stats', {}),
      bff.get<{ code: number; data?: TaskListData }>('/task/list', {})
    ])
    if (mine?.code !== 1) {
      note.value = mine?.msg || '邀请码没取回来'
      enabled.value = false
      loaded.value = true
      return
    }
    code.value = mine.data?.code || ''
    enabled.value = mine.data?.enabled !== false && mine.data?.enabled !== 0
    filled.value = truthy(mine.data?.filled)
    benefits.value = stats?.data?.benefits || mine.data?.benefits || null
    const total = stats?.data?.inviteCount ?? stats?.data?.count
    if (total != null) count.value = Number(total)

    const groups = tasks?.code === 1 ? tasks.data?.groups || [] : []
    const titleMap = new Map<string, string>()
    let found: StarTask | null = null
    for (const group of groups) {
      for (const task of group.tasks || []) {
        if (!task?.taskKey) continue
        if (task.title) titleMap.set(task.taskKey, task.title)
        if (task.taskKey === FILL_TASK_KEY) found = task
      }
    }
    titles.value = titleMap
    fillTask.value = found
    loaded.value = true
    if (enabled.value) await list.reload()
  }

  async function copyCode() {
    if (!enabled.value) {
      feedback.note.value = '邀请功能未开启'
      return
    }
    if (!code.value) return
    await copyText(code.value)
    feedback.note.value = '邀请码已复制'
  }

  /** 提交他人邀请码：成功后整表刷新，奖励提示按 auto/manual 分支 */
  async function submitFill(raw: string): Promise<boolean> {
    if (busyFill.value) return false
    if (!enabled.value) {
      feedback.note.value = '邀请功能未开启'
      return false
    }
    if (!canFill.value) {
      feedback.note.value = '当前不可填写'
      return false
    }
    const value = String(raw || '').trim()
    if (!value) {
      feedback.note.value = '请输入邀请码'
      return false
    }
    if (code.value && value.toUpperCase() === code.value.toUpperCase()) {
      feedback.note.value = '不能填写自己的邀请码'
      return false
    }
    busyFill.value = true
    const res = await bff.post<{ code: number; msg?: string; data?: FillResult }>('/invite/fill', {
      code: value
    })
    busyFill.value = false
    if (res?.code !== 1) {
      feedback.note.value = res?.msg || '填写失败'
      return false
    }
    filled.value = true
    const mode = String(res.data?.claimMode || fillMode.value).toLowerCase()
    let tip = res.msg || '填写成功'
    if (mode === 'auto') {
      if (fillChips.value.length) tip = '奖励已自动到账'
    } else if (res.data?.claimable === true || res.data?.status === 'claimable') {
      if (!tip.includes('领取')) tip += '，可领取填写奖励'
    }
    feedback.note.value = tip
    await load()
    return true
  }

  /** 填写奖励领取：签名在服务端算（`/api/sign` kind=taskClaim） */
  async function claimFill() {
    if (busyClaim.value || !fillClaimable.value) return
    busyClaim.value = true
    const res = await bff.post<{ code: number; msg?: string }>('/sign', {
      kind: 'taskClaim',
      taskKey: FILL_TASK_KEY
    })
    busyClaim.value = false
    feedback.note.value = res?.msg || (res?.code === 1 ? '领取成功' : '领取失败')
    await load()
  }

  return {
    code,
    enabled,
    loaded,
    count,
    note: computed(() => note.value || feedback.note.value),
    statsText,
    inviteLimitTip,
    fillMode,
    fillChips,
    fillTip,
    fillClaimable,
    fillDone,
    canFill,
    busyFill,
    busyClaim,
    benefitsIntro,
    benefitItems,
    showBenefits,
    benefitText,
    activityTaskNames,
    isActivityBenefit,
    list,
    load,
    copyCode,
    submitFill,
    claimFill
  }
}