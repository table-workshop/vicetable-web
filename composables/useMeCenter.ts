import type { StarMeData, StarSigninConfig, StarUser } from '~/types/starpro'
import { cutText } from '~/utils/richText'
import { levelOf, levelProgress, stampDate } from '~/utils/formatApp'
import { isSigninEnabled } from '~/utils/appSwitch'
import { useAppInfo } from '~/composables/useAppInfo'

/**
 * 「我的」页取数 / 动作。
 *
 * 对齐 App `StarAPP源码/ViceTable/pages/tabPage/user.vue`：
 *  - `getUserData()`   → `SProUsers/userData`（assets / likeNum / fanNum / postNum …）
 *  - `userPurview()`   → 由登录态快照直接判（站点管理员视为 purview 5），不再单独请求
 *  - `withSpSet()`     → `SProMultiApp/info`（currencyName / switchArticle / switchForum / switchShop）
 *  - 签到               → `task/signin/config` 只读状态；签到动作在 `pages/me/signin.vue`（App 的按钮也是跳转，不在「我的」页直接签）
 *
 * 页面本体在 `pages/me/index.vue`；`introduce` 只有 `SProUsers/userInfo` 有（userData 不返回）。
 */

export interface MeEntry {
  key: string
  label: string
  /** 站内页面路径：每个入口都必须落到真实页面 */
  to: string
  /** 站内统一线性图标名 */
  icon: string
}

export interface MeStat {
  key: string
  label: string
  value: number
  icon: string
  tone: 'pink' | 'cyan' | 'gold' | 'violet'
  to?: string
}

interface MeCenterData {
  me: StarMeData | null
  profile: StarUser | null
  cfg: StarSigninConfig | null
}

export async function useMeCenter() {
  const auth = useAuth()
  const bff = useBff()
  const uid = computed(() => Number(auth.user?.uid || 0))
  const logged = computed(() => Boolean(auth.logged && uid.value > 0))

  // 站点开关是公开接口，未登录也要取，否则宫格会少条（App 的 SpSet 同样全局可用）
  const { app, currencyName } = useAppInfo()

  const { data } = await useAsyncData<MeCenterData>('me', async () => {
    if (!logged.value) {
      return { me: null, profile: null, cfg: null }
    }
    const [me, profile, cfg] = await Promise.all([
      bff.get<{ code: number; data?: StarMeData }>('/SProUsers/userData', {}),
      bff.get<{ code: number; data?: StarUser }>('/SProUsers/userInfo', { key: uid.value }),
      bff.get<{ code: number; data?: StarSigninConfig }>('/task/signin/config', {})
    ])
    return {
      me: me?.code === 1 ? me.data ?? null : null,
      profile: profile?.code === 1 ? profile.data ?? null : null,
      cfg: cfg?.code === 1 ? cfg.data ?? null : null
    }
  }, { watch: [logged, uid] })

  const me = computed(() => data.value?.me ?? null)
  const profile = computed(() => data.value?.profile ?? null)
  const cfg = computed(() => data.value?.cfg ?? null)

  /** App `subText(userInfo.introduce, 10)`：空就给这句，超长截断加省略号 */
  const intro = computed(() => {
    if (!logged.value) return '登录后查看等级、金币与签到记录。'
    return cutText(profile.value?.introduce || '', 10) || '还没有个人介绍哦'
  })

  /**
   * 昵称/头像/等级/会员一律以 `SProUsers/userInfo` 为准：App `pages/tabPage/user.vue:879-898`
   * 每次显示都拿回源数据覆盖 `localStorage.userinfo` 里的 isvip / experience，登录快照只是那份缓存的等价物。
   */
  const name = computed(() => {
    if (!logged.value) return '还没登录'
    return (
      profile.value?.screenName ||
      profile.value?.name ||
      auth.user?.screenName ||
      auth.user?.name ||
      '这位'
    )
  })
  const avatar = computed(() => profile.value?.avatar || auth.user?.avatar || '')
  const experience = computed(() => Number(profile.value?.experience ?? auth.user?.experience ?? 0))
  const level = computed(() => levelOf(experience.value))
  const progress = computed(() => levelProgress(experience.value))
  // App 与 useAuth 都用「>0」判定：`isvip` 是等级/到期相关数值，可能大于 1
  const isVip = computed(() => Number(profile.value?.isvip ?? auth.user?.isvip ?? 0) > 0)
  const currency = currencyName
  /** App 钱包卡副标题：`邀请好友赚取更多{currencyName}` */
  const inviteHint = computed(() => '邀请好友赚取更多' + currency.value)

  /** 钱包卡只认 `SProUsers/userData.assets`（App 同款，未取到就是 0），不拿登录快照的旧余额充数 */
  const assets = computed(() => Number(me.value?.assets ?? 0))

  /** 账号名与注册日期：顶部个人卡只展示 API 已有的字段，不猜字段 */
  const handle = computed(() => profile.value?.name || auth.user?.name || '')
  const memberSince = computed(() => stampDate(Number(me.value?.created || 0)))

  const stats = computed<MeStat[]>(() => [
    { key: 'assets', label: '金币', value: assets.value, icon: 'wallet', tone: 'pink', to: '/me/wallet' },
    { key: 'post', label: '主题', value: Number(me.value?.postNum || 0), icon: 'edit', tone: 'cyan', to: '/me/posts' },
    { key: 'like', label: '获赞', value: Number(me.value?.likeNum || 0), icon: 'heart', tone: 'violet' },
    { key: 'fan', label: '粉丝', value: Number(me.value?.fanNum || 0), icon: 'user', tone: 'gold', to: '/me/fans' },
    { key: 'follow', label: '关注', value: Number(me.value?.followNum || 0), icon: 'link', tone: 'cyan', to: '/me/follows' }
  ])

  /** 站标，未登录时替头像（App 未登录用占位头像，网页端用站点 logo 更像一页封面） */
  const logo = computed(() => String(app.value?.logo || ''))

  const signinOn = computed(() => isSigninEnabled(cfg.value?.enabled))
  const signedToday = computed(() => Boolean(cfg.value?.signedToday))
  const signDays = computed(() => Number(cfg.value?.continuousDays || 0))
  const signLabel = computed(() =>
    !signinOn.value ? '未开启' : signedToday.value ? '已签到' : '签到'
  )
  const signNote = computed(() => {
    if (!logged.value) return '登录后才能签到'
    if (!signinOn.value) return '站点还没打开签到'
    if (signedToday.value) return `已连续签到 ${signDays.value} 天`
    return `连续 ${signDays.value} 天，今天还没签`
  })

  /**
   * 功能宫格。开关语义照 App 模板：
   * `tzof==1` 我的帖子 / 关注动态、`wzof==1` 我的文章、`tzof==2||wzof==2` 我的关注、
   * `shopof==1` 我的店铺、`shopof==2` 我的订单。
   */
  const grid = computed<MeEntry[]>(() => {
    const wzof = Number(app.value?.switchArticle ?? 0)
    const tzof = Number(app.value?.switchForum ?? 0)
    const shopof = Number(app.value?.switchShop ?? 0)
    const list: MeEntry[] = []
    if (tzof === 1) {
      list.push({ key: 'post', label: '我的帖子', to: '/me/posts', icon: 'edit' })
      list.push({ key: 'feed', label: '关注动态', to: '/follow?from=me', icon: 'flame' })
    }
    if (tzof === 2 || wzof === 2) list.push({ key: 'follow', label: '我的关注', to: '/me/follows', icon: 'user' })
    if (wzof === 1 || wzof === 2) list.push({ key: 'mark', label: '我的收藏', to: '/me/marks', icon: 'bookmark' })
    list.push({ key: 'moment', label: '我的动态', to: '/me/moments', icon: 'grid' })
    list.push({ key: 'invite', label: '我的邀请', to: '/me/invite', icon: 'gift' })
    if (shopof === 2) list.push({ key: 'order', label: '我的订单', to: '/me/orders', icon: 'bag' })
    if (shopof === 1) list.push({ key: 'shop', label: '我的店铺', to: '/me/shop', icon: 'bag' })
    list.push({ key: 'blue', label: '蓝V申请', to: '/me/identify', icon: 'shield' })
    list.push({ key: 'task', label: '每日任务', to: '/me/task', icon: 'trophy' })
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
    if (shopof === 1) list.push({ key: 'order', label: '我的订单', to: '/me/orders', icon: 'bag' })
    list.push({ key: 'profile', label: '个人资料', to: '/settings/profile', icon: 'user' })
    list.push({ key: 'identify', label: '实名认证', to: '/me/identify', icon: 'shield' })
    if (shopof === 2) list.push({ key: 'safe', label: '账号安全', to: '/settings/security', icon: 'lock' })
    list.push({ key: 'settings', label: '系统设置', to: '/settings', icon: 'settings' })
    return list
  })

  return {
    logged,
    uid,
    name,
    handle,
    avatar,
    intro,
    level,
    experience,
    progress,
    isVip,
    currency,
    inviteHint,
    assets,
    logo,
    memberSince,
    stats,
    signLabel,
    signNote,
    signinOn,
    signedToday,
    signDays,
    grid,
    rows
  }
}
