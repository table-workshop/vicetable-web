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