/**
 * 隐私开关：关注列表 / 粉丝列表是否对外展示。
 *
 * 对齐 App `pages/user/socialPrivacy.vue:99-100` 与上游 `TypechoUsersController`：
 *  - 读 `SProUsers/userStatus`：`followListVisible` 管关注列表、`fanListVisible` 管粉丝列表，非 0 为展示；
 *  - 写 `SProUsers/setSocialVisible?fanVisible=0|1&followVisible=0|1`（GET，参数走 query），
 *    服务端两个参数只认 0/1，成功后 App 会重新拉一次 userStatus —— 网页端同样以回源结果为准，
 *    不把本地乐观值当最终态。
 */
interface SocialVisibility {
  fanListVisible: number
  followListVisible: number
}

interface StatusReply {
  code: number
  msg?: string
  data?: SocialVisibility
}

interface WriteReply {
  code: number
  msg?: string
}

export function useSocialPrivacy() {
  const bff = useBff()
  const auth = useAuth()

  const fanVisible = ref(true)
  const followVisible = ref(true)
  const loading = ref(false)
  const loaded = ref(false)
  const note = ref('')
  const noteBad = ref(false)
  const saving = ref<'' | 'fan' | 'follow'>('')

  async function read() {
    const res = await bff.get<StatusReply>('/SProUsers/userStatus', {})
    if (res?.code !== 1) return false
    fanVisible.value = Number(res.data?.fanListVisible ?? 0) !== 0
    followVisible.value = Number(res.data?.followListVisible ?? 0) !== 0
    return true
  }

  async function load() {
    if (!auth.logged) {
      loaded.value = false
      return
    }
    loading.value = true
    note.value = ''
    noteBad.value = false
    try {
      if (!(await read())) {
        note.value = '隐私设置没取回来，稍后再试'
        noteBad.value = true
        return
      }
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  async function flush(which: 'fan' | 'follow') {
    saving.value = which
    note.value = ''
    noteBad.value = false
    try {
      const res = await bff.get<WriteReply>('/SProUsers/setSocialVisible', {
        fanVisible: fanVisible.value ? 1 : 0,
        followVisible: followVisible.value ? 1 : 0
      })
      if (res?.code !== 1) {
        note.value = res?.msg || '没保存上，再试一次'
        noteBad.value = true
        await read()
        return
      }
      await read()
      note.value = res.msg || '已保存'
    } finally {
      saving.value = ''
    }
  }

  function toggleFan() {
    if (saving.value) return
    fanVisible.value = !fanVisible.value
    void flush('fan')
  }

  function toggleFollow() {
    if (saving.value) return
    followVisible.value = !followVisible.value
    void flush('follow')
  }

  return { fanVisible, followVisible, loading, loaded, note, noteBad, saving, load, toggleFan, toggleFollow }
}
