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
  /** 当前用户是否已加入（sectionList 行上也带，App section.vue 用它决定 加入/退出） */
  isFollow?: number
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
  /** 用户自封的称号，帖子/评论/通知里直接显示（App 各页 `userJson.customize`） */
  customize?: string
  local?: string
  bantime?: number
  /** userList(order=created) 返回的注册时间 */
  created?: number | string
  /** `SProUsers/userInfo` 会带，会话详情用来显示在线 */
  isOnline?: number
  screenName?: string
  introduce?: string
}

/** 用户排行榜一行：App `pages/user/rank.vue` 读的字段（`SProUsers/userList?order=` 返回） */
export interface StarRankUser extends StarUser {
  rankNo?: number | string
  recommendScore?: number
  activeScore?: number
  assets?: number
  fanCount?: number
  postCount?: number
  commentCount?: number
  isBanPermanent?: number | boolean
  isVipPermanent?: number | boolean
}

/** 榜单快照：推荐/活跃榜的 `rankMeta`，文案口径见 App `utils/rankMeta.js` */
export interface StarRankMeta {
  rankType?: string
  period?: string
  periodKey?: string
  periodLabel?: string
  periodStart?: number
  periodEnd?: number
  computedAt?: number
  nextUpdateAt?: number
  updated?: boolean
}

/** 邀请记录一行：关系时间由 `invite/list` 给出，不是用户自身的注册时间 */
export interface StarInviteUser extends StarUser {
  /** 老版邀请列表头像字段，App `invite.vue` 也回落到它 */
  userAvatar?: string
  created?: number | string
  bindTime?: number | string
  time?: number | string
}

/** 邀请权益（`invite/myCode` 或 `invite/stats` 的 `benefits`） */
export interface StarInviteBenefit {
  key?: string
  title?: string
  desc?: string
  /** 接口可能给 true/false 或 1/0 */
  enabled?: boolean | number
  taskKeys?: string[]
}

export interface StarInviteBenefits {
  /** 权益说明，正文里的「货币」按站点资产名替换 */
  pageDescription?: string
  items?: StarInviteBenefit[]
  activityReward?: { taskKeys?: string[] }
}

/** 私聊单条消息（`SProChat/msgList{chatid,limit,page}`，data 按 created 正序，末条最新） */
export interface StarChatMsg {
  id?: number
  uid: number
  cid?: number
  /** 0 文本 / 1 图片 / 2 语音 / 4 系统提示 / 5 转账 */
  type: number
  text?: string
  url?: string
  duration?: number
  size?: number
  previewText?: string
  created: number
  mentions?: number[]
  userJson?: StarUser
}

export interface StarPostVideo {
  src: string
  poster?: string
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
  /** 1=草稿（SProForum/draftList 返回的也是 StarPost） */
  isDraft?: number
  videoPost: number
  videoUrl: string
  videoimg: string
  videoPoster?: string
  images: string[]
  videos: (StarPostVideo | string)[]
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
  /** featuredRankList 返回的名次（并列时分段相同，App getRankNo 优先用它） */
  rankNo?: number | string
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
  isClock?: number
  moderators?: StarModerator[]
}

/** GET task/sectionSignin/config（圈子签到，与全站 task/signin/config 不同一套字段） */
export interface StarSectionSigninConfig {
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
  postJson?: { id: number; title?: string; section?: number; sectionJson?: StarSection }
  parentJson?: string | StarComment | null
}

/** 打赏记录（postRewardList） */
export interface StarRewardLog {
  num?: number
  created?: number
  userJson?: StarUser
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

/** 商品列表行（App `pages/components/shopItem.vue`，`SProShop/shopList` 的 data） */
export interface StarShopRow {
  id: number
  title?: string
  imgurl?: string
  price?: number | string
  vipDiscount?: number | string
  status?: number
  sellNum?: number
  num?: number
  type?: number
  sort?: number
  subtype?: number
  userJson?: StarUser
}

/** 售出订单行（`SProUserlog/orderSellList` 的 data；App `pages/user/sellorder.vue`） */
export interface StarSellOrder {
  id: number
  /** 秒级时间戳 */
  created?: number
  /** 买家 uid */
  uid?: number
  userEmail?: string
  /** 上游拼好的 `姓名|手机号|地址` */
  address?: string
  shopInfo?: {
    id?: number
    type?: number
    title?: string
    price?: number | string
  } | null
}

/** 商品分类（`SProShop/shopTypeList`；`parent==0` 是一级大类） */
export interface StarShopCategory {
  id: number
  name: string
  parent: number
}

/** VIP 套餐（App `pages/user/buyvip.vue` getVipTypeList → vipTypeListStar 的 `data.vip`） */
export interface StarVipPlan {
  id: number
  name: string
  price: number | string
  intro?: string
  /** 额外赠送天数，App 只在 >0 时显示角标 */
  giftDay?: number
}

/** VIP 站点折扣（App getVipInfo → `SProShop/vipInfo` 的 `data`） */
export interface StarVipInfo {
  /** 后端可能给字符串 '1.0'；App 用 == 比较，这里统一 Number() */
  vipDiscount?: number | string
  vipPrice?: number | string
  scale?: number | string
  vipDay?: number | string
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
  /** 站点主体（App `pages/user/about.vue` 的 GetAppSubject，后台可能留空） */
  appSubject?: string
  /** 备案号（同上 GetAppBeianNo） */
  appBeianNo?: string
  tippingEnabled?: number
  tippingUserDisplayMode?: number
  shareEnabled?: number
  currencyName?: string
  /** 资产名（App `pages/user/task.vue:294` 的 `assetsname`，缺省回退 currencyName） */
  assetsname?: string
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
  /** 个人实名入口开关（App utils/multiAppExtensions.js:33，缺省 0 关） */
  switchConsumerIdentify?: number
  /** 企业蓝V入口开关（同上，缺省 1 开） */
  switchCompanyIdentify?: number
  inviteRewardDescription?: string
  vipPrivilegeDescription?: string
  checkInPageDescription?: string
  taskPageDescription?: string
  /** 私信转账（App utils/chatTransferSpark.js DEFAULTS）：开关与金额区间，后端可能给字符串 */
  chatTransferEnabled?: number | string
  chatTransferMin?: number | string
  chatTransferMax?: number | string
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

/** 一条奖励（签到 / 任务都用这个形状）；`num`/`value` 是旧字段，App `rewardAmount` 会依次兜底 */
export interface StarRewardItem {
  type: 'assets' | 'experience' | string
  amount: number
  num?: number
  value?: number
}

/** 每日签到档位（App `signin.vue` dailyRewards） */
export interface StarDailyReward {
  day: number
  rewards: StarRewardItem[]
}

/** 连续 / 累计签到额外奖励（App `signin.vue` continuousBonuses / totalBonuses） */
export interface StarBonusReward {
  requireDays: number
  rewards: StarRewardItem[]
  claimed?: boolean
}

/** GET task/signin/config（App pages/user/signin.vue:279 loadConfig） */
export interface StarSigninConfig {
  /** 后端可能给 true/false 或 1/0 */
  enabled: boolean | number
  signedToday: boolean | number
  continuousDays: number
  totalDays: number
  pageDescription?: string
  dailyRewards?: StarDailyReward[]
  continuousBonuses?: StarBonusReward[]
  totalBonuses?: StarBonusReward[]
  /** App `signin.vue:304` 同时接受 `{day,rewards}` 与裸数组两种回包 */
  todayPreview?: { day?: number; rewards?: StarRewardItem[] } | StarRewardItem[]
}

/** GET task/signin/calendar?month=YYYY-MM */
interface StarSigninCalendarDay {
  date: string
  signed: boolean | number
}

export interface StarSigninCalendar {
  days?: StarSigninCalendarDay[]
}

/** 任务的跳转配置：type 为 none/url/其它（其它即 App 内部路径） */
export interface StarTaskJump {
  type?: string
  value?: string
}

/** GET task/list 的一条任务（字段照 App pages/user/task.vue） */
export interface StarTask {
  taskKey: string
  title: string
  description?: string
  /** blocked / claimable / claimed / finished / locked，App 一律 lowercase 后比较 */
  status?: string | number
  /** 后端这几个计数字段可能给字符串，App 一律 Number() 后再算 */
  progress?: number | string
  max?: number | string
  maxPerPeriod?: number | string
  claimedCount?: number | string
  claimableCount?: number | string
  /** manual 手动领取 / auto 自动到账 */
  claimMode?: string
  sort?: number | string
  rewards?: StarRewardItem[]
  jump?: StarTaskJump
}

/** GET task/list 的分组 */
export interface StarTaskGroup {
  group: string
  title?: string
  tasks?: StarTask[]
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
  /** 蓝V认证（userStatus 可能不返回，缺省按未认证） */
  lvrz?: number
  lvrzName?: string
  assets: number
  fanNum: number
  followNum: number
  bantime: number
  /** 快照写入时间（秒） */
  iat: number
}

/** 用户主页资料（`SProUsers/userInfo?key=uid`，App pages/contents/userinfo.vue:1072 getUserInfo） */
export interface StarProfile {
  uid: number
  /** 登录名（站长的这一项是数字串），展示用 screenName */
  name: string
  screenName: string
  avatar: string
  /** 主页封面，空串时用头像兜底 */
  userBg: string
  /** 性别，App 只认 'man' / 'woman' */
  url: string
  local: string
  introduce: string
  /** 自定义身份标签 */
  customize: string
  isvip: number
  vip: number
  experience: number
  /** 蓝V认证 1 = 已认证 */
  lvrz: number
  lvrzName: string
  /** 实名认证 1 = 已实名 */
  smrz: number
  groupKey: string
  fanNum: number
  followNum: number
  likeNum: number
  /** 当前登录者是否已关注 TA（未登录恒 0） */
  isFollow: number
  posttime?: number
  /** 部分接口（本人 userInfo/userData）会带注册时间 */
  created?: number
  isOnline?: number
  canViewFanList?: number
  canViewFollowList?: number
}

/** 动态（`SProSpace/spaceList`，App pages/components/spaceItem.vue） */
export interface StarSpace {
  id: number
  uid: number
  /** 0 图文 / 1 文章分享 / 2 转发 / 3 动态评论 / 4 视频 / 5 商品 / 6 论坛帖子分享 */
  type: number
  text: string
  /** `||` 分隔的图片串 */
  pic: string
  /** 转发/评论指向的动态 id；`spaceInfo` 会带，列表项不一定带 */
  toid?: number
  /** 服务端已切好的图片数组（`spaceList` 会带，`spaceInfo` 不带） */
  picList?: string[]
  created: number
  likes: number
  isLikes: number
  reply: number
  forward: number
  /** 1 = 仅自己可见 */
  onlyMe: number
  /** `type==3` 回复某条评论时，后端把被回复的那条塞进来（App `spaceCommentItem.vue:189` 读 `text`/`pic`） */
  parentJson?: { id?: number; text?: string; username?: string; pic?: string } | string | null
  userJson?: StarUser
  forwardJson?: {
    id: number
    uid?: number
    username?: string
    text?: string
    pic?: string
    type?: number
  } | null
  /** `type==1` 帖子分享带上来的文章卡片（App `mySpace.vue` `contentJson`） */
  contentJson?: {
    cid: number
    title?: string
    text?: string
    images?: string[]
  } | null
  /** `type==5` 商品分享带上来的商品卡片（App `mySpace.vue` `shopJson`） */
  shopJson?: {
    id: number
    title?: string
    imgurl?: string
    price?: number
    num?: number
  } | null
  /** `type==6` 论坛帖子分享带上来的帖子卡片（App `space/post.vue` `postJson`） */
  postJson?: {
    id?: number
    title?: string
  } | null
}

/** 会话列表项（`SProChat/myChat{limit,page,order:'lastTime'}`） */
export interface StarChat {
  id: number
  /** 我 */
  uid: number
  /** 服务端按「看的人」重排：uid=对方、toid=我自己（不是对端，别用它当 peer uid） */
  toid: number
  /** 0 私聊 / 1 群聊（myChat 只回私聊） */
  type: number
  ban: number
  msgNum?: number
  /**
   * 服务端按行内 `uid` 视角命名的未读：正常私信行 `uid` 是对方、`toid` 是我，
   * 此时我的未读在 `otherUnRead`，`myUnRead` 是对方那侧的未读。
   * App 也按 `chat.uid === 当前 uid` 分流，见 `pages/tabPage/msg.vue:180`。
   */
  myUnRead: number
  otherUnRead: number
  lastTime: number
  created?: number
  lastMsgPreview?: string
  lastMsg: {
    id?: number
    uid?: number
    cid?: number
    /** 0 文本 / 1 图片 / 2 语音 / 4 系统提示 / 5 转账 */
    type?: number
    text?: string
    created?: number
  } | null
  userJson?: StarUser
}

/**
 * 单个会话的详情行。群聊来自 `SProChat/groupInfo{id}`（`uid`=群主）；
 * 私聊 `groupInfo` 会回「群聊不存在」，改用 `myChat` 里的同一行（`userJson.uid` 才是对端）。
 */
export interface StarChatGroup {
  id?: number
  /** 0 私聊 / 1 群聊 */
  type?: number
  /** 群聊：管理员开启的全体禁言；私聊：屏蔽 */
  ban?: number
  name?: string
  pic?: string
  uid?: number
  userJson?: StarUser
}

/** 收件箱条目（`SProUsers/inbox{type}`）：`uid` 是动作发起人，`touid` 是收件人 */
export interface StarInboxItem {
  id: number
  /** fan / postComment / finance / system */
  type: string
  actionType?: string
  uid: number
  touid: number
  text: string
  created: number
  isread: number
  value?: number
  cid?: number
  pic?: string
  postTitle?: string
  /** 系统通知的操作人（管理员/审核员），App 在底部显示「操作人：xxx」 */
  operatorJson?: StarUser
  /** 管理审核类通知的类型标记，见 App utils/inboxSystemRoute.js */
  auditType?: string
  /** 帖子相关系统通知带的帖子摘要（真实接口多数只回 value） */
  postJson?: { id?: number; title?: string; isVideo?: number }
  /** 文章相关通知的文章摘要 */
  contentsInfo?: { cid?: number; title?: string }
  /** 文章标题（contentsInfo 缺省时的兜底） */
  contenTitle?: string
  /** 部分互动通知把图片挂在评论摘要上（App `getCommentPics` 的兜底顺序） */
  commentsInfo?: { pic?: string }
  commentJson?: { pic?: string }
  /** 互动通知落在动态还是帖子：动态提醒回 `space`，帖子提醒回 `post` */
  bizType?: string
  /** 动态提醒带的动态摘要，id 是动态详情 id */
  spaceJson?: { id?: number; text?: string }
  /** 1 = 视频帖 */
  isVideo?: number
  userJson?: StarUser
}

/** 未读汇总（`SProUsers/unreadNum`，App 消息 tab 的三块数字都来自这里） */
export interface StarUnread {
  total: number
  chat: number
  comment: number
  fan: number
  finance: number
  system: number
  atMention: number
  taskClaimable: number
  forumModeratorTodo: number
}
