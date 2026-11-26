/**
 * 「私信」入口：App 是先 `SProChat/getPrivateChat{touid}` 拿 chatid 再跳会话页。
 * 网页端各处（用户主页、消息抽屉）都走这里，避免重复实现。
 */
export function useOpenChat() {
  const bff = useBff()
  const auth = useAuth()
  const busy = ref(false)
  const note = ref('')

  async function open(uid: number, name: string) {
    if (!auth.logged) {
      await navigateTo('/login?from=' + encodeURIComponent('/user/' + uid))
      return
    }
    if (busy.value) return
    busy.value = true
    note.value = ''
    try {
      const res = await bff.get<{ code?: number; msg?: string; data?: number }>('/SProChat/getPrivateChat', {
        touid: uid
      })
      const chatid = Number(res?.data || 0)
      if (Number(res?.code) === 1 && chatid) {
        await navigateTo('/chat/' + chatid + '?uid=' + uid + '&name=' + encodeURIComponent(name))
        return
      }
      note.value = res?.msg || '私信没打开'
    } finally {
      busy.value = false
    }
  }

  return { busy, note, open }
}
