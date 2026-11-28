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

  return { devices, loading, loaded, note, busy, loadDevices, revoke, revokeAll, changePassword }
}