import type { StarPost } from '~/types/starpro'
import { collectMentionUids } from '~/utils/mention'

/** 帖子列表的提及展示名：只补正文里出现过的 uid，避免整页请求用户详情。 */
export function usePostMentionNames(getPosts: () => StarPost[]) {
  const badges = useUserBadges()
  const names = ref<Record<string, string>>({})

  async function hydrate() {
    const uids = collectMentionUids(getPosts().map((post) => post.text))
    if (!uids.length) {
      names.value = {}
      return
    }
    await badges.ensure(uids)
    names.value = Object.fromEntries(uids.map((id) => [String(id), badges.displayName(id)]))
  }

  watch(() => getPosts().map((post) => post.text).join('|'), () => void hydrate())

  return { names, hydrate }
}
