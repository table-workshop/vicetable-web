/** 全局消息轮询；当前会话自己的 msgList 轮询仍是 3s */
const RT_POLL_MS = 15000

let timer: ReturnType<typeof setInterval> | null = null
let listening = false

/** 页面可见、聚焦或网络恢复时立即同步，其余时间由后台轮询触发同一份取数 */
export function useMessageRealtime(syncLive: () => Promise<void>) {
  const auth = useAuth()

  function onVisibility() {
    if (document.visibilityState === 'visible') void syncLive()
  }

  function onWake() {
    void syncLive()
  }

  function startRealtime() {
    if (!import.meta.client || !auth.logged) return
    if (!listening) {
      document.addEventListener('visibilitychange', onVisibility)
      window.addEventListener('focus', onWake)
      window.addEventListener('online', onWake)
      listening = true
    }
    if (timer) return
    void syncLive()
    timer = setInterval(() => {
      if (document.visibilityState === 'visible') void syncLive()
    }, RT_POLL_MS)
  }

  function stopRealtime() {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
    if (!import.meta.client || !listening) return
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('focus', onWake)
    window.removeEventListener('online', onWake)
    listening = false
  }

  return { startRealtime, stopRealtime }
}
