import type { StarInboxItem } from '~/types/starpro'
import { collectMentionUids } from '~/utils/mention'

/** 收件箱正文的提及展示名：互动、系统通知共用同一套补名规则。 */
export function useInboxMentionNames(getItems: () => StarInboxItem[]) {
  const badges = useUserBadges()
  const names = ref<Record<string, string>>({})

  async function hydrate() {
    const uids = collectMentionUids(
      getItems().flatMap((item) => [item.text, item.spaceJson?.text])
    )
    if (!uids.length) {
      names.value = {}
      return
    }
    await badges.ensure(uids)
    names.value = Object.fromEntries(uids.map((uid) => [String(uid), badges.displayName(uid)]))
  }

  watch(
    () => getItems().map((item) => `${item.text || ''}|${item.spaceJson?.text || ''}`).join('||'),
    () => void hydrate()
  )

  return { names, hydrate }
}
