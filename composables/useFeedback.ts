/**
 * 帖子页通用的「一次操作」反馈：忙状态 + 一句提示 + 可选二次确认。
 * 赞/藏/打赏/关注/付费/管理/评论都复用它，避免每处再各写一遍 busy/note。
 */
export function useFeedback() {
  const busy = ref(false)
  const note = ref('')

  async function run<T>(fn: () => Promise<T>, confirmText?: string): Promise<T | null> {
    if (busy.value) return null
    if (confirmText && import.meta.client && !window.confirm(confirmText)) return null
    busy.value = true
    note.value = ''
    try {
      return await fn()
    } finally {
      busy.value = false
    }
  }

  return { busy, note, run }
}
