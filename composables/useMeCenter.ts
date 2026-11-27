import type {
  StarAppSwitch,
  StarMeData,
  StarRewardItem,
  StarSigninConfig,
  StarSigninResult,
  StarUser
} from '~/types/starpro'
import { buildClaimSign } from '~/utils/claimSign'
import { cutText } from '~/utils/richText'
import { formatNumber, levelOf } from '~/utils/formatApp'

/**
 * 「我的」页取数 / 动作。
 *
 * 对齐 App `StarAPP源码/ViceTable/pages/tabPage/user.vue`：
 *  - `getUserData()`   → `SProUsers/userData`（assets / likeNum / fanNum / postNum …）
 *  - `userPurview()`   → 由登录态快照直接判（站点管理员视为 purview 5），不再单独请求
 *  - `withSpSet()`     → `SProMultiApp/info`（currencyName / switchArticle / switchForum / switchShop）
 *  - 签到               → `task/signin/config` 读状态，`task/signin` + claimSign 执行（同 App pages/user/signin.vue:374）
 *
 * 页面本体在 `pages/me.vue`；`introduce` 只有 `SProUsers/userInfo` 有（userData 不返回）。
 */

export interface MeEntry {
  key: string
  label: string
  /** 站内已经存在的页面才给 to，其余先占位（用户要求：需要新增页面的暂时不做） */
  to?: string
}

export interface MeCenterData {
  me: StarMeData | null
  profile: StarUser | null
  cfg: StarSigninConfig | null
  app: StarAppSwitch | null
}

export async function useMeCenter() {
  const auth = useAuth()
  const bff = useBff()
  const feedback = useFeedback()
  const appKey = String(useRuntimeConfig().public.multiAppKey)

  const uid = computed(() => Number(auth.user?.uid || 0))
  const logged = computed(() => Boolean(auth.logged && uid.value > 0))

  const { data, refresh } = await useAsyncData<MeCenterData>('me', async () => {
    // 开关是公开接口，未登录也要取，否则宫格会少条（App 的 SpSet 同样全局可用）
    const appTask = bff.get<{ code: number; data?: StarAppSwitch }>('/SProMultiApp/info', { key: appKey })
    if (!logged.value) {
      const app = await appTask
      return { me: null, profile: null, cfg: null, app: app?.code === 1 ? app.data ?? null : null }
    }
    const [me, profile, cfg, app] = await Promise.all([
      bff.get<{ code: number; data?: StarMeData }>('/SProUsers/userData', {}),
      bff.get<{ code: number; data?: StarUser }>('/SProUsers/userInfo', { key: uid.value }),
      bff.get<{ code: number; data?: StarSigninConfig }>('/task/signin/config', {}),
      appTask
    ])
    return {
      me: me?.code === 1 ? me.data ?? null : null,
      profile: profile?.code === 1 ? profile.data ?? null : null,
      cfg: cfg?.code === 1 ? cfg.data ?? null : null,
      app: app?.code === 1 ? app.data ?? null : null
    }
  }, { watch: [logged, uid] })

  const me = computed(() => data.value?.me ?? null)
  const profile = computed(() => data.value?.profile ?? null)
  const cfg = computed(() => data.value?.cfg ?? null)
  const app = computed(() => data.value?.app ?? null)

  /** App `subText(userInfo.introduce, 10)`：空就给这句，超长截断加省略号 */
  const intro = computed(() => {
    if (!logged.value) return '登录后这里显示你的头像、等级和金币。'
    return cutText(profile.value?.introduce || '', 10) || '还没有个人介绍哦'
  })

  const name = computed(() => {
    if (!logged.value) return '还没登录'
    return auth.user?.screenName || auth.user?.name || profile.value?.screenName || '这位'
  })
  const avatar = computed(() => auth.user?.avatar || profile.value?.avatar || '')
  const level = computed(() => levelOf(Number(auth.user?.experience ?? 0)))
  // App 与 useAuth 都用「>0」判定：`isvip` 是等级/到期相关数值，可能大于 1
  const isVip = computed(() => Number(auth.user?.isvip ?? 0) > 0)
  /** 会员有效期（App 不显示，但 web 上写清到期更好核对 vip 字段语义） */
  const vipUntil = computed(() => {
    const ts = Number(auth.user?.vip || 0)
    if (!ts) return ''
    return new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit'
    }).format(new Date(ts * 1000))
  })

  const currency = computed(() => String(app.value?.currencyName || '').trim() || '金币')
  /** App 钱包卡副标题：`邀请好友赚取更多{currencyName}` */
  const inviteHint = computed(() => '邀请好友赚取更多' + currency.value)

  /** userData 的 assets 才是实时余额；登录快照里的 assets 可能过期 */
  const assets = computed(() => Number(me.value?.assets ?? auth.user?.assets ?? 0))

  /** 站标，未登录时替头像（App 未登录用占位头像，网页端用站点 logo 更像一页封面） */
  const logo = computed(() => String(app.value?.logo || ''))

  /**
   * 首屏事实条。App「我的」没有这一块，但首屏只有头像和名字撑不满一屏，
   * 这里放四个真实数字（帖子/粉丝/关注/经验）；未登录用破折号占位，几何不跳。
   */
  const facts = computed(() => {
    const dash = '—'
    const on = logged.value
    return [
      { k: '帖子', v: on ? formatNumber(Number(me.value?.postNum || 0)) : dash },
      { k: '粉丝', v: on ? formatNumber(Number(me.value?.fanNum || 0)) : dash },
      { k: '关注', v: on ? formatNumber(Number(me.value?.followNum || 0)) : dash },
      { k: '经验', v: on ? formatNumber(Number(me.value?.experience || 0)) : dash }
    ]
  })

  const signinOn = computed(() => Boolean(cfg.value?.enabled))
  const signedToday = computed(() => Boolean(cfg.value?.signedToday))
  const signDays = computed(() => Number(cfg.value?.continuousDays || 0))
  const signLabel = computed(() =>
    !signinOn.value ? '未开启' : signedToday.value ? '已签到' : '签到'
  )
  const signDisabled = computed(() => !signinOn.value || signedToday.value)
  const signNote = computed(() => {
    if (!logged.value) return '登录后才能签到'
    if (!signinOn.value) return '站点还没打开签到'
    if (signedToday.value) return `已连续签到 ${signDays.value} 天`
    return `连续 ${signDays.value} 天，今天还没签`
  })

  const signBusy = ref(false)

  function rewardText(list?: StarRewardItem[]) {
    return (list || [])
      .filter((r) => Number(r?.amount) > 0)
      .map((r) => `${Number(r.amount)}${r.type === 'experience' ? ' 经验' : ' ' + currency.value}`)
      .join('、')
  }

  /** 对齐 App pages/user/signin.vue:374 doSignin：POST task/signin，带 claimSign('signin') */
  async function signin() {
    if (signBusy.value || !logged.value || !signinOn.value || signedToday.value) return
    signBusy.value = true
    try {
      const res = await bff.post<{ code: number; msg?: string; data?: StarSigninResult }>(
        '/task/signin',
        { ...buildClaimSign(uid.value, 'signin') }
      )
      if (res?.code !== 1) {
        feedback.note.value = res?.msg || '签到失败'
        await refresh()
        return
      }
      const got = rewardText(res.data?.rewards) + (res.data?.bonusRewards?.length ? '，额外 ' + rewardText(res.data.bonusRewards) : '')
      feedback.note.value = got ? `签到成功：${got}` : '签到成功'
      await refresh()
      await auth.refresh()
    } finally {
      signBusy.value = false
    }
  }

  /**
   * 功能宫格。开关语义照 App 模板：
   * `tzof==1` 我的帖子、`wzof==1` 我的文章、`tzof==2||wzof==2` 我的关注、
   * `shopof==1` 我的店铺、`shopof==2` 我的订单。
   */
  const grid = computed<MeEntry[]>(() => {
    const wzof = Number(app.value?.switchArticle ?? 0)
    const tzof = Number(app.value?.switchForum ?? 1)
    const shopof = Number(app.value?.switchShop ?? 0)
    const list: MeEntry[] = []
    if (wzof === 1) list.push({ key: 'article', label: '我的文章' })
    if (tzof === 1) list.push({ key: 'post', label: '我的帖子', to: `/user/${uid.value}` })
    if (tzof === 2 || wzof === 2) list.push({ key: 'follow', label: '我的关注' })
    list.push({ key: 'moment', label: '我的动态' })
    list.push({ key: 'invite', label: '我的邀请' })
    if (shopof === 1) list.push({ key: 'shop', label: '我的店铺' })
    if (shopof === 2) list.push({ key: 'order', label: '我的订单' })
    list.push({ key: 'blue', label: '蓝V申请' })
    list.push({ key: 'task', label: '每日任务' })
    return list
  })

  /**
   * 竖排入口。App 在这里的开关口径和宫格是反的（`pages/tabPage/user.vue:277`
   * 是 `shopof==1` 才显示「我的订单」，`:312` 是 `shopof==2` 才显示「账号安全」），
   * 网页端照抄，别按宫格语义「修正」。
   * App 里还有「管理中心 / 圈子管理中心」，网页端按用户要求不做。
   */
  const rows = computed<MeEntry[]>(() => {
    const shopof = Number(app.value?.switchShop ?? 0)
    const list: MeEntry[] = []
    if (shopof === 1) list.push({ key: 'order', label: '我的订单' })
    list.push({ key: 'profile', label: '个人资料', to: '/settings/profile' })
    list.push({ key: 'identify', label: '实名认证' })
    if (shopof === 2) list.push({ key: 'safe', label: '账号安全' })
    return list
  })

  /** 宫格里没有「设置」页，App 的 settext 说明在 v2 配置里不存在，故只留一句占位说明 */
  const soonNote = computed(() => '标记「待开放」的入口要等对应页面做出来，先占位。')

  return {
    logged,
    uid,
    name,
    avatar,
    intro,
    level,
    isVip,
    vipUntil,
    currency,
    inviteHint,
    assets,
    logo,
    facts,
    signinOn,
    signedToday,
    signDays,
    signLabel,
    signDisabled,
    signNote,
    signBusy,
    note: feedback.note,
    grid,
    rows,
    soonNote,
    signin
  }
}
