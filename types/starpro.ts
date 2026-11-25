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
export interface StarCommentSubmit {
  code: number
  msg: string
  data?: { visible?: boolean; status?: number; id?: number }
}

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
  tippingEnabled?: number
  tippingUserDisplayMode?: number
  shareEnabled?: number
  currencyName?: string
  uploadCapabilities?: unknown
}

export interface StarSession {
  token: string
  uid: number
  name: string
  screenName: string
  avatar: string
  group: string
  isvip: number
  vip: number
  experience: number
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
