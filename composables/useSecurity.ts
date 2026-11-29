/**
 * 账号安全，对齐 App：
 *  - 改密码 `pages/user/useredit.vue:920-960`：`SProUsers/changePassword{oldPassword,password}`（POST），
 *    成功后 App 清本地登录态并回首页 —— 网页端同样退出，再跳登录页。
 *  - 设备管理 `pages/user/deviceList.vue`：`SProUsers/deviceList`（POST）→ 数组；
 *    踢单个 `SProUsers/deviceRevoke{sessionId}`、全踢 `SProUsers/deviceRevokeAll`。
 */
interface DeviceRow {
  sessionId?: string
  deviceName?: string
  isCurrent?: number | boolean
  loginType?: string
  ipLocation?: string
  isOnline?: number
  createTime?: number
  /** `createTime` 换成秒：这个接口给的是毫秒，页面时间格式化吃秒 */
  loginAt?: number
}

function toDevice(row: DeviceRow): DeviceRow {
  return { ...row, loginAt: row.createTime ? Math.floor(row.createTime / 1000) : undefined }
}

export function useSecurity() {
  const bff = useBff()
  const auth = useAuth()

  const devices = ref<DeviceRow[]>([])
  const loading = ref(false)
  const loaded = ref(false)
  const note = ref('')
  const busy = ref(false)

  /** 多设备登录：`isMultiDevice` 是用户开关，`systemMultiDevice` 是站点策略（0 时不让人改） */
  const multi = ref({ isMultiDevice: 0, systemMultiDevice: 0, loaded: false })

  async function loadMulti() {
    if (!auth.logged) return
    const res = await bff.get<{ code: number; data?: { isMultiDevice?: number; systemMultiDevice?: number } }>(
      '/SProUsers/userInfo',
      { key: Number(auth.user?.uid || 0) }
    )
    if (res?.code !== 1) return
    multi.value = {
      isMultiDevice: Number(res.data?.isMultiDevice) === 1 ? 1 : 0,
      systemMultiDevice: Number(res.data?.systemMultiDevice) === 1 ? 1 : 0,
      loaded: true
    }
  }

  /**
   * App `deviceList.vue:onMultiDeviceTap`：关掉多设备时服务端会顺手清掉其它会话，
   * 所以先确认再发；站点策略关着时按钮直接禁用，不假装能点。
   */
  async function setMulti(next: number) {
    if (busy.value || multi.value.systemMultiDevice === 0) return
    if (next === 0 && !window.confirm('关闭后将自动移除其他所有已登录设备，是否继续？')) return
    busy.value = true
    note.value = ''
    try {
      const res = await bff.post<{ code: number; msg?: string }>('/SProUsers/setMultiDevice', {
        isMultiDevice: next
      })
      if (res?.code !== 1) {
        note.value = res?.msg || '没保存上，稍后再试'
        return
      }
      multi.value = { ...multi.value, isMultiDevice: next }
      note.value = res.msg || '已保存'
      if (next === 0) await loadDevices()
    } finally {
      busy.value = false
    }
  }

  async function loadDevices() {
    if (!auth.logged) {
      devices.value = []
      loaded.value = false
      return
    }
    loading.value = true
    note.value = ''
    try {
      const res = await bff.post<{ code: number; msg?: string; data?: DeviceRow[] }>('/SProUsers/deviceList')
      if (res?.code !== 1) {
        note.value = res?.msg || '设备列表没取回来，稍后再试'
        return
      }
      devices.value = (res.data ?? []).map(toDevice)
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  async function revoke(sessionId?: string) {
    if (!sessionId || busy.value) return
    busy.value = true
    note.value = ''
    try {
      const res = await bff.post<{ code: number; msg?: string }>('/SProUsers/deviceRevoke', { sessionId })
      if (res?.code !== 1) {
        note.value = res?.msg || '下线没成功，稍后再试'
        return
      }
      devices.value = devices.value.filter((d) => d.sessionId !== sessionId)
      note.value = res.msg || '已下线该设备'
    } finally {
      busy.value = false
    }
  }

  async function revokeAll() {
    if (busy.value) return
    if (!window.confirm('确定要下线除当前设备外的所有设备吗？')) return
    busy.value = true
    note.value = ''
    try {
      const res = await bff.post<{ code: number; msg?: string }>('/SProUsers/deviceRevokeAll')
      if (res?.code !== 1) {
        note.value = res?.msg || '下线没成功，稍后再试'
        return
      }
      await loadDevices()
      note.value = res.msg || '已下线其它设备'
    } finally {
      busy.value = false
    }
  }

  async function changePassword(oldPassword: string, password: string, repeat: string) {
    if (!oldPassword || !password || !repeat) {
      note.value = '三个输入框都要填'
      return false
    }
    if (password !== repeat) {
      note.value = '两次密码不一致'
      return false
    }
    busy.value = true
    note.value = ''
    try {
      const res = await bff.post<{ code: number; msg?: string }>('/SProUsers/changePassword', {
        oldPassword,
        password
      })
      if (res?.code !== 1) {
        note.value = res?.msg || '密码没改成，稍后再试'
        return false
      }
      // App 改完清本地登录态再回首页；网页端同样把服务端会话一起退掉
      await auth.logout()
      await navigateTo('/login?changed=1')
      return true
    } finally {
      busy.value = false
    }
  }

  return { devices, loading, loaded, note, busy, multi, loadDevices, loadMulti, setMulti, revoke, revokeAll, changePassword }
}