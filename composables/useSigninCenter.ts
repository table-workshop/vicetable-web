import type { StarRewardItem, StarSigninCalendar, StarSigninConfig, StarUser } from '~/types/starpro'
import { levelProgress } from '~/utils/formatApp'
import { formatRewardItem, hasPositiveRewards, pickDailyRewards, rewardAmount } from '~/utils/taskReward'
import { shanghaiDateTime, shanghaiDay } from '~/utils/time'
import { isSigninEnabled } from '~/utils/appSwitch'

/**
 * 签到中心（`pages/me/signin.vue`），逐行对齐 App `pages/user/signin.vue`：
 *  - `task/signin/config` 取等级/连续/累计/档位/额外奖励；
 *  - `task/signin/calendar?month=YYYY-MM` 取月历；
 *  - `SProUsers/userInfo{key:uid}` 取经验值算等级进度；
 *  - 签到走 `/api/sign`（服务端签名），成功后刷新配置、月历与登录快照。
 */

export interface SigninCell {
  date: string
  day: string
  signed: boolean
  isToday: boolean
}

interface SigninBase {
  cfg: StarSigninConfig | null
  experience: number
}

function monthOf(year: string, month: string): string {
  return `${year}-${month}`
}

function pad2(n: number): string {
  return n < 10 ? '0' + n : String(n)
}

export async function useSigninCenter() {
  const auth = useAuth()
  const bff = useBff()
  const { app, currencyName } = useAppInfo()
  const feedback = useFeedback()

  const uid = computed(() => Number(auth.user?.uid || 0))
  const logged = computed(() => Boolean(auth.logged && uid.value > 0))

  const now = shanghaiDateTime(new Date())
  const month = ref(monthOf(now.year, now.month))

  // 两个 useAsyncData 必须**同步**发起：先在 await 之后再调 Nuxt 组合式函数会丢 setup 上下文，
  // SSR 直接 500（`[nuxt] instance unavailable`）。所以先建好两支，再一起等。
  const baseData = useAsyncData<SigninBase>('me-signin', async () => {
    if (!logged.value) return { cfg: null, experience: 0 }
    const [cfg, profile] = await Promise.all([
      bff.get<{ code: number; data?: StarSigninConfig }>('/task/signin/config', {}),
      bff.get<{ code: number; data?: StarUser }>('/SProUsers/userInfo', { key: uid.value })
    ])
    return {
      cfg: cfg?.code === 1 ? cfg.data ?? null : null,
      experience: Number(profile?.code === 1 ? profile.data?.experience ?? 0 : 0)
    }
  }, { watch: [logged, uid] })

  const calendarData = useAsyncData<StarSigninCalendar>(
    'me-signin-calendar',
    async () => {
      if (!logged.value) return { days: [] }
      const res = await bff.get<{ code: number; data?: StarSigninCalendar }>('/task/signin/calendar', { month: month.value })
      return res?.code === 1 ? res.data ?? { days: [] } : { days: [] }
    },
    { watch: [month, logged] }
  )

  await Promise.all([baseData, calendarData])

  const { data: base, refresh, pending } = baseData
  const { data: calendar, refresh: refreshCalendar, pending: calendarPending } = calendarData

  const cfg = computed(() => base.value?.cfg ?? null)
  const experience = computed(() => base.value?.experience ?? Number(auth.user?.experience || 0))
  const level = computed(() => levelProgress(experience.value))
  const assetsName = computed(() => String(app.value?.assetsname || '').trim() || currencyName.value)

  const signinEnabled = computed(() => isSigninEnabled(cfg.value?.enabled))
  const signedToday = computed(() => Boolean(cfg.value?.signedToday))
  const continuousDays = computed(() => Number(cfg.value?.continuousDays || 0))
  const totalDays = computed(() => Number(cfg.value?.totalDays || 0))
  const pageDescription = computed(() => String(cfg.value?.pageDescription || '').replace(/<[^>]+>/g, ''))

  const dailyRewards = computed(() => cfg.value?.dailyRewards || [])
  const continuousBonuses = computed(() => cfg.value?.continuousBonuses || [])
  const totalBonuses = computed(() => cfg.value?.totalBonuses || [])

  /** 今日预览奖励：接口只给正数项；没有就按连续天推算档位（App `displayTodayRewards`） */
  const todayPreview = computed<StarRewardItem[]>(() => {
    const preview = cfg.value?.todayPreview
    const list = Array.isArray(preview) ? preview : Array.isArray(preview?.rewards) ? preview.rewards : []
    return list.filter((item) => rewardAmount(item) > 0)
  })
  const todayPreviewDay = computed(() => {
    const preview = cfg.value?.todayPreview
    return Array.isArray(preview) ? 0 : Number(preview?.day) || 0
  })
  const displayTodayRewards = computed<StarRewardItem[]>(() => {
    if (hasPositiveRewards(todayPreview.value)) return todayPreview.value
    const next = todayPreviewDay.value > 0
      ? todayPreviewDay.value
      : signedToday.value
        ? continuousDays.value || 1
        : continuousDays.value + 1
    return pickDailyRewards(dailyRewards.value, next)
  })

  /** 每日档位高亮：优先接口给的 preview.day，否则按已签/下一签推算 */
  const activeDay = computed(() => {
    if (todayPreviewDay.value > 0) return todayPreviewDay.value
    if (signedToday.value) return continuousDays.value || 1
    return continuousDays.value + 1
  })

  const cells = computed<SigninCell[]>(() => {
    const [year, mon] = month.value.split('-').map(Number)
    const startWeek = new Date(Date.UTC(year, mon - 1, 1)).getUTCDay()
    const dayCount = new Date(Date.UTC(year, mon, 0)).getUTCDate()
    const today = shanghaiDay(Math.floor(Date.now() / 1000))
    const signedMap = new Map((calendar.value?.days || []).map((item) => [item.date, Boolean(item.signed)]))
    const out: SigninCell[] = []
    for (let i = 0; i < startWeek; i++) out.push({ date: '', day: '', signed: false, isToday: false })
    for (let day = 1; day <= dayCount; day++) {
      const date = `${year}-${pad2(mon)}-${pad2(day)}`
      out.push({ date, day: String(day), signed: signedMap.get(date) ?? false, isToday: date === today })
    }
    return out
  })

  const monthLabel = computed(() => {
    const [year, mon] = month.value.split('-')
    return `${year}年${Number(mon)}月`
  })

  function changeMonth(delta: number) {
    const [year, mon] = month.value.split('-').map(Number)
    const d = new Date(Date.UTC(year, mon - 1 + delta, 1))
    month.value = monthOf(String(d.getUTCFullYear()), pad2(d.getUTCMonth() + 1))
  }

  const toastOpen = ref(false)
  const toastLines = ref<string[]>([])

  async function signin() {
    if (feedback.busy.value || !logged.value || !signinEnabled.value || signedToday.value) return
    feedback.note.value = ''
    await feedback.run(async () => {
      try {
        const res = await $fetch<{ code: number; msg?: string; data?: { rewards?: StarRewardItem[]; bonusRewards?: StarRewardItem[] } }>('/api/sign', {
          method: 'POST',
          body: { kind: 'signin' }
        })
        if (res?.code !== 1) {
          feedback.note.value = res?.msg || '签到失败'
          await Promise.all([refresh(), refreshCalendar()])
          return
        }
        const lines = [
          ...(res.data?.rewards || []).map((item) => formatRewardItem(item, assetsName.value)),
          ...(res.data?.bonusRewards || []).map((item) => '额外 ' + formatRewardItem(item, assetsName.value))
        ].filter(Boolean)
        toastLines.value = lines
        toastOpen.value = true
        await Promise.all([refresh(), refreshCalendar(), auth.refresh()])
      } catch {
        feedback.note.value = '网络开小差了，待会儿再试'
      }
    })
  }

  return {
    month,
    monthLabel,
    cells,
    weekLabels: ['日', '一', '二', '三', '四', '五', '六'],
    changeMonth,
    experience,
    level,
    assetsName,
    signinEnabled,
    signedToday,
    continuousDays,
    totalDays,
    pageDescription,
    dailyRewards,
    continuousBonuses,
    totalBonuses,
    displayTodayRewards,
    activeDay,
    loading: computed(() => pending.value || calendarPending.value),
    signing: feedback.busy,
    note: feedback.note,
    toastOpen,
    toastLines,
    signin
  }
}
