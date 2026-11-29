/**
 * 登录设备与「允许多设备同时登录」开关，对齐 App `pages/user/deviceList.vue`：
 * `SProUsers/deviceList`（POST）→ 数组，createTime 是毫秒、页面时间格式化吃秒；
 * 踢单个 `SProUsers/deviceRevoke{sessionId}`、全踢 `SProUsers/deviceRevokeAll`；
 * `isMultiDevice` 是用户开关，`systemMultiDevice` 是站点策略（0 时不让改）。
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

export function useDevices() {
  const bff = useBff()
  const auth = useAuth()

  const devices = ref<DeviceRow[]>([])
  const loading = ref(false)
  const loaded = ref(false)
  const note = ref('')
  const busy = ref(false)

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

  return { devices, loading, loaded, note, busy, multi, loadDevices, loadMulti, setMulti, revoke, revokeAll }
}
