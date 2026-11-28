/**
 * 「私信」入口：App 是先 `SProChat/getPrivateChat{touid}` 拿 chatid 再跳会话页。
 * 网页端各处（用户主页、消息抽屉）都走这里，避免重复实现。
 */
export function useOpenChat() {
  const bff = useBff()
  const auth = useAuth()
  const busy = ref(false)
  const note = ref('')

  /** `text` 是 App `chat.vue?text=` 的预填内容（举报/帮助页带过来的原因） */
  async function open(uid: number, name: string, text = '') {
    if (!auth.logged) {
      await navigateTo('/login?from=' + encodeURIComponent('/user/' + uid))
      return
    }
    if (Number(auth.user?.uid || 0) === Number(uid)) {
      note.value = '不能给自己发私信'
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
        let to = '/chat/' + chatid + '?uid=' + uid + '&name=' + encodeURIComponent(name)
        const draft = String(text || '').trim()
        if (draft) to += '&text=' + encodeURIComponent(draft)
        await navigateTo(to)
        return
      }
      note.value = res?.msg || '私信没打开'
    } finally {
      busy.value = false
    }
  }

  return { busy, note, open }
}
