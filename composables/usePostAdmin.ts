import type { StarPost } from '~/types/starpro'
import { buildPostActionFlags, countAdminFlags } from '~/utils/postPermissions'

/**
 * 帖子「更多」菜单：App `pages/forum/info.vue:20-132` 的 popup 同款。
 * 举报 / 编辑给普通用户和管理者共用，编辑跳本站 `pages/compose.vue?id=`（App 是 `pages/edit/addPost?type=edit`）；
 * 其余动作是 `SProForum/post*`。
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
  const menuOpen = ref(false)

  const flags = computed(() =>
    buildPostActionFlags({
      isAuthor: opts.isAuthor.value,
      purview: opts.purview.value,
      group: opts.group.value
    })
  )
  /** flags 的键与 PostAdminPanel 渲染的项一一对应，直接数就是菜单项数 */
  const menuCount = computed(() => Object.values(flags.value).filter(Boolean).length)
  const adminCount = computed(() => countAdminFlags(flags.value))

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
      menuOpen.value = false
      opts.feedback.note.value = res?.msg || '操作成功了'
      if (path === 'postDelete') await navigateTo('/')
      else await opts.refresh()
    }, confirmText)
  }

  return { menuOpen, flags, menuCount, adminCount, callback, moderate }
}
