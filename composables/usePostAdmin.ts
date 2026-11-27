import type { StarPost } from '~/types/starpro'
import { buildPostActionFlags } from '~/utils/postPermissions'

/**
 * 管理菜单。
 * App 的「编辑帖子」跳独立页 `pages/edit/addPost?type=edit`，网页端没有编辑页，
 * 这里就不渲染该入口（避免死链）；其余动作与 App 一致，均为 `SProForum/post*`。
 */
export function usePostAdmin(opts: {
  id: number
  post: ComputedRef<StarPost | null>
  isAuthor: ComputedRef<boolean>
  purview: ComputedRef<number>
  group: ComputedRef<string>
  feedback: ReturnType<typeof useFeedback>
  refresh: () => Promise<unknown>
}) {
  const bff = useBff()
  const adminOpen = ref(false)

  const flags = computed(() =>
    buildPostActionFlags({
      isAuthor: opts.isAuthor.value,
      purview: opts.purview.value,
      group: opts.group.value,
      status: opts.post.value?.status,
      isrecommend: opts.post.value?.isrecommend,
      isTop: opts.post.value?.isTop,
      isswiper: opts.post.value?.isswiper
    })
  )
  /** 与 PostAdminPanel 实际渲染的按钮一一对应（编辑/审核入口网页端没有，不计数） */
  const adminCount = computed(() => {
    const f = flags.value
    return [f.showRecommend, f.showSectionTop, f.showGlobalTop, f.showSwiper, f.showLock, f.showDelete].filter(
      Boolean
    ).length
  })

  const callback = computed(() => ({
    recommend: Number(opts.post.value?.isrecommend || 0) === 1 ? 0 : 1,
    sectionTop: Number(opts.post.value?.isTop || 0) === 1 ? 0 : 1,
    globalTop: Number(opts.post.value?.isTop || 0) === 2 ? 0 : 2,
    swiper: Number(opts.post.value?.isswiper || 0) === 1 ? 0 : 1,
    lock: Number(opts.post.value?.status || 0) === 2 ? 1 : 2
  }))

  /** `postDelete` 走 GET，其余走 POST（App 同款调用姿势） */
  async function moderate(path: string, type?: number, confirmText?: string) {
    await opts.feedback.run(async () => {
      const body = type === undefined ? { id: opts.id } : { id: opts.id, type }
      const res =
        path === 'postDelete'
          ? await bff.get<{ code: number; msg?: string }>(`/SProForum/${path}`, body)
          : await bff.post<{ code: number; msg?: string }>(`/SProForum/${path}`, body)
      if (res?.code !== 1) {
        opts.feedback.note.value = res?.msg || '操作没成功'
        return
      }
      adminOpen.value = false
      opts.feedback.note.value = res?.msg || '操作成功了'
      if (path === 'postDelete') await navigateTo('/')
      else await opts.refresh()
    }, confirmText)
  }

  return { adminOpen, flags, adminCount, callback, moderate }
}
