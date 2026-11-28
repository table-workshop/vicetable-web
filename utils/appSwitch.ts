/**
 * 与 App 共用的运营开关。
 * App `utils/api.js` 顶部把 `onlineSwitch` 写死为 1，`showUserOnlineStatus()` 据此决定
 * 会话列表绿点、会话页顶栏「在线/离线」、私聊资料头像状态点是否出现。
 * 网页端也只认这一个开关：改 0 就整站不再展示在线状态。
 */
const ONLINE_SWITCH = 1

/** 是否展示在线状态（对齐 App `showUserOnlineStatus()`） */
export function showUserOnline(): boolean {
  return ONLINE_SWITCH === 1
}

/**
 * 签到开关（`task/signin/config` 的 `enabled`）。
 * 对齐 App `pages/user/signin.vue:296` 的 `d.enabled !== false && d.enabled !== 0`：
 * 只有明确的 0 / false 算关闭；接口偶尔把数字写成字符串，`'0'` 同样算关闭。
 */
export function isSigninEnabled(value: unknown): boolean {
  return value !== false && value !== 0 && value !== '0'
}
