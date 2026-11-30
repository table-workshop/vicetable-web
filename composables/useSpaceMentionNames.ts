import type { StarSpace } from '~/types/starpro'
import { collectMentionUids } from '~/utils/mention'

/** 动态列表的提及展示名：正文和转发正文里的协议 uid 都补上。 */
export function useSpaceMentionNames(getSpaces: () => StarSpace[]) {
  const badges = useUserBadges()
  const names = ref<Record<string, string>>({})

  async function hydrate() {
    const texts = getSpaces().flatMap((space) => [space.text, space.forwardJson?.text])
    const uids = collectMentionUids(texts)
    if (!uids.length) {
      names.value = {}
      return
    }
    await badges.ensure(uids)
    names.value = Object.fromEntries(uids.map((id) => [String(id), badges.displayName(id)]))
  }

  watch(
    () => getSpaces().flatMap((space) => [space.text || '', space.forwardJson?.text || '']).join('|'),
    () => void hydrate()
  )

  return { names, hydrate }
}
