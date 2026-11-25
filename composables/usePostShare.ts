import type { StarAppSwitch, StarPost } from '~/types/starpro'

/**
 * 分享。
 * 对齐 App `pages/forum/info.vue:2087-2111 toShare` / `2321-2329 copyShare`：
 * 开关是 `shareEnabled → shareof`；App 的分享面板只有「复制链接 / 微博」两项。
 */
export function usePostShare(opts: {
  id: number
  post: ComputedRef<StarPost | null>
  app: ComputedRef<StarAppSwitch | null>
  note: Ref<string>
}) {
  const shareOpen = ref(false)
  const shareOn = computed(() => Number(opts.app.value?.shareEnabled ?? 0) === 1)
  const shareUrl = computed(() =>
    import.meta.client ? window.location.href : `/post/${opts.id}`
  )
  const weiboUrl = computed(() => {
    const title = encodeURIComponent(opts.post.value?.title || '')
    return `https://service.weibo.com/share/share.php?url=${encodeURIComponent(shareUrl.value)}&title=${title}`
  })

  async function copyShare() {
    shareOpen.value = false
    if (!import.meta.client) return
    try {
      await navigator.clipboard.writeText(
        `${opts.post.value?.title || ''} - ViceTable | 链接：${shareUrl.value}`
      )
      opts.note.value = '链接复制成功'
    } catch {
      opts.note.value = '复制没成功，手动选一下地址栏'
    }
  }

  return { shareOpen, shareOn, shareUrl, weiboUrl, copyShare }
}
