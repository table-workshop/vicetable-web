/** 任务标识 → 中文名。照 App `utils/taskReward.js:156-186` 的 TASK_KEY_LABELS。 */

const TASK_KEY_LABELS: Record<string, string> = {
  daily_login: '每日登录',
  online_duration: '在线时长',
  section_signin: '圈子签到',
  post_create: '发帖',
  forum_comment: '帖子评论',
  space_create: '发动态',
  article_create: '发文章',
  article_comment: '文章评论',
  follow: '关注用户',
  tip: '打赏',
  forum_like: '点赞帖子',
  space_like: '点赞动态',
  bind_qq: '绑定QQ',
  bind_wx: '绑定微信',
  bind_wb: '绑定微博',
  realname: '实名认证',
  blue_v: '蓝V认证',
  post_featured: '被加精',
  post_liked: '帖子被点赞',
  post_commented: '帖子被评论',
  followed: '被关注',
  invite_code_fill: '填写邀请码'
}

/** 接口给了任务标题就用标题，没有则按标识翻；都不认识时原样显示标识 */
export function taskKeyLabel(taskKey?: string | null, titleMap?: Map<string, string> | null): string {
  const key = String(taskKey || '')
  if (!key) return ''
  const fromApi = titleMap?.get(key)
  return fromApi ? String(fromApi) : TASK_KEY_LABELS[key] || key
}