export interface StarSection {
  id: number
  name: string
  text: string
  pic: string
  parent: number
  postNum: number
  followNum: number
  orderKey: number
  restrictKey: number
}

export interface StarUser {
  uid: number
  name: string
  avatar: string
  groupKey: string
  isvip: number
  smrz: number
  lvrzName: string
  /** 以下字段 postInfo / postCommentList 的 userJson 里带，App 也直接用 */
  experience?: number
  vip?: number
  lvrz?: number
  local?: string
  bantime?: number
}

export interface StarPost {
  id: number
  title: string
  text: string
  section: number
  created: number
  modified: number
  isImageTextPost: number
  isMd: number
  videoPost: number
  videoUrl: string
  videoimg: string
  videoPoster?: string
  images: string[]
  videos: string[]
  views: number
  likes: number
  isLikes: number
  isMark: number
  marksNum: number
  isFollow: number
  commentsNum: number
  replyTime: number
  isTop: number
  isrecommend: number
  isswiper: number
  status: number
  /** 作者 uid（App 用它判断 isAuthor，比自己拿 userJson 比对更可靠） */
  authorId?: number
  sid?: number
  lvrz?: number
  heatScore?: number
  userJson?: StarUser
  sectionJson?: StarSection
}

export interface StarModerator {
  id: number
  uid: number
  sectionId: number
  purview: number
  appointedBy: number
  userJson?: StarUser
}

/** sectionInfo 比 sectionList 多出的字段：背景图 / 圈主 / 签到 */
export interface StarSectionDetail extends StarSection {
  bg?: string
  slug?: string
  sectionExp?: number
  isrecommend?: number
  clockNum?: number
  isFollow?: number
  isClock?: number
  moderators?: StarModerator[]
}

export interface StarSigninConfig {
  enabled: boolean | number
  sectionId: number
  signedToday?: boolean
  totalDays?: number
  max?: number
  maxPerPeriod?: number
  claimedCount?: number
  claimableCount?: number
  progress?: number
  claimMode?: string
  rewards?: unknown[]
  status?: string
  title?: string
  description?: string
}

export interface StarList<T> {
  code: number
  msg: string
  total?: number
  count?: number
  data: T[]
}

export interface StarComment {
  id: number
  postId?: number
  forumid?: number
  text: string
  created: number
  userJson?: StarUser
  /** postCommentList 真实字段（App postCommentItem 全用到） */
  uid?: number
  parent?: number
  section?: number
  likes?: number
  isLikes?: number
  status?: number
  pic?: string
  mentions?: string
  postJson?: { id: number; title?: string }
  parentJson?: string | StarComment | null
}

/** 打赏记录（postRewardList） */
export interface StarRewardLog {
  num?: number
  created?: number
  userJson?: StarUser
}

/** /SProForum/postInfo 的提交回执（App 读 msg + visible） */
/** 付费阅读商品（App pages/forum/info.vue:2736-2778 getShopList 只取 type==4） */
export interface StarShopItem {
  id: number
  type: number
  price: number
  vipDiscount?: number
  name?: string
  intro?: string
  pic?: string
}

/** 首页横幅广告（App pages/tabPage/home.vue:1071-1090 getAdsList type=1） */
export interface StarAd {
  img: string
  url?: string
  urltype?: number
  name?: string
  intro?: string
  type?: number
}

/** 前台可见开关（App utils/multiAppInfo.js 把 SProMultiApp/info 映射成 dsof/dsstyle/shareof/assetsname） */
export interface StarAppSwitch {
  name?: string
  logo?: string
  tippingEnabled?: number
  tippingUserDisplayMode?: number
  shareEnabled?: number
  currencyName?: string
  uploadCapabilities?: unknown
  /** 文章模块开关 → App 的 wzof（0 关 / 1 内容 / 2 论坛共用），见 utils/multiAppInfo.js:79 */
  switchArticle?: number
  /** 圈子模块开关 → App 的 tzof（同上） */
  switchForum?: number
  /** 商城开关 → App 的 shopof（1 卖家视角 / 2 买家视角），见 utils/multiAppInfo.js:81 */
  switchShop?: number
  switchShopPublish?: number
  switchVip?: number
  switchPay?: number
  inviteRewardDescription?: string
  vipPrivilegeDescription?: string
  checkInPageDescription?: string
  taskPageDescription?: string
}

/** 「我的」页数字摘要（GET SProUsers/userData，App pages/tabPage/user.vue:988 getUserData） */
export interface StarMeData {
  assets: number
  points: number
  experience: number
  /** App 只存不用，语义不明，故不参与渲染 */
  isClock: number
  fanNum: number
  followNum: number
  likeNum: number
  postNum: number
  postCommentNum: number
  contentsNum: number
  commentsNum: number
  created: number
  systemBan: number
  fanListVisible: number
  followListVisible: number
}

/** 一条奖励（签到 / 任务都用这个形状） */
export interface StarRewardItem {
  type: 'assets' | 'experience' | string
  amount: number
}

/** GET task/signin/config（App pages/user/signin.vue:279 loadConfig） */
export interface StarSigninConfig {
  enabled: boolean
  signedToday: boolean
  continuousDays: number
  totalDays: number
  pageDescription?: string
  dailyRewards?: { day: number; rewards: StarRewardItem[] }[]
  continuousBonuses?: { requireDays: number; rewards: StarRewardItem[]; claimed?: boolean }[]
  totalBonuses?: { requireDays: number; rewards: StarRewardItem[]; claimed?: boolean }[]
  todayPreview?: { day?: number; rewards?: StarRewardItem[] }
}

/** POST task/signin 的回执 */
export interface StarSigninResult {
  totalDays?: number
  continuousDays?: number
  rewards?: StarRewardItem[]
  bonusRewards?: StarRewardItem[]
}

/**
 * 网页端登录态快照：由 server/utils/auth.ts 用 `SProUsers/userStatus`（带 token）
 * 拉满后签进 httpOnly cookie `vt_sess`，前端只读不改。
 * 字段名对齐 userStatus 的返回，不再经过 App 那层 `group → groupKey` 映射。
 */
export interface AuthUser {
  uid: number
  name: string
  screenName: string
  avatar: string
  groupKey: string
  isvip: number
  vip: number
  experience: number
  assets: number
  fanNum: number
  followNum: number
  bantime: number
  /** 快照写入时间（秒） */
  iat: number
}
