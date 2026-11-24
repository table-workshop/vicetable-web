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
}

export interface StarPost {
  id: number
  title: string
  text: string
  section: number
  created: number
  modified: number
  isImageTextPost: number
  videoPost: number
  videoUrl: string
  videoimg: string
  images: string[]
  videos: string[]
  views: number
  likes: number
  commentsNum: number
  replyTime: number
  isTop: number
  isrecommend: number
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