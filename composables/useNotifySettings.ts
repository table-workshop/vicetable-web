/**
 * 消息通知设置。接口契约按上游控制器 `TypechoUsersController.notifySettings` /
 * `notifySettingsUpdate` 与 `UserNotifySettingServiceImpl.listSettings` 逐字核对：
 *  - 读：POST `SProUsers/notifySettings`（token 由 BFF 补）→ `data.groups[{key,name,items[]}]`，
 *    item 是 `{key,name,group,groupName,enabled}`，服务端已按「当前用户可用」过滤过；
 *    同时回一份扁平 `data.settings`，分组才是页面要的结构。
 *  - 写：POST `SProUsers/notifySettingsUpdate{key,enabled}`；服务端成功时把整份设置再回一遍，
 *    直接用返回值覆盖本地，避免「本地已切、后台没落库」的漂移。
 *  - `enabled` 只认 0/1，传别的值会被服务端拒；`updateSettingsCount<1`（没有任何有效修改）也回 code 0。
 */
export interface NotifyItem {
  key: string
  name: string
  group?: string
  groupName?: string
  enabled: number
}

export interface NotifyGroup {
  key: string
  name: string
  items: NotifyItem[]
}

interface NotifyData {
  settings?: NotifyItem[]
  groups?: NotifyGroup[]
}

interface NotifyReply {
  code: number
  msg?: string
  data?: NotifyData
}

export function useNotifySettings() {
  const bff = useBff()
  const auth = useAuth()

  const groups = ref<NotifyGroup[]>([])
  const loading = ref(false)
  const loaded = ref(false)
  const note = ref('')
  const noteBad = ref(false)
  const saving = ref('')

  const total = computed(() => groups.value.reduce((n, g) => n + g.items.length, 0))

  /** 服务端归一：缺分组时退回扁平列表，只留真正能切的项 */
  function apply(data?: NotifyData | null) {
    const source: NotifyGroup[] =
      data?.groups?.length
        ? data.groups
        : data?.settings?.length
          ? [{ key: 'all', name: '', items: data.settings }]
          : []
    groups.value = source
      .map((g) => ({
        key: String(g.key ?? ''),
        name: String(g.name ?? ''),
        items: (g.items ?? [])
          .filter((it) => it && it.key)
          .map((it) => ({ ...it, enabled: Number(it.enabled) === 1 ? 1 : 0 }))
      }))
      .filter((g) => g.items.length > 0)
    loaded.value = true
  }

  async function load() {
    if (!auth.logged) {
      groups.value = []
      loaded.value = false
      return
    }
    loading.value = true
    note.value = ''
    noteBad.value = false
    try {
      const res = await bff.post<NotifyReply>('/SProUsers/notifySettings')
      if (res?.code !== 1) {
        note.value = res?.msg || '通知设置没取回来，稍后再试'
        noteBad.value = true
        return
      }
      apply(res.data)
    } finally {
      loading.value = false
    }
  }

  async function toggle(item: NotifyItem) {
    if (saving.value) return
    const next = item.enabled === 1 ? 0 : 1
    item.enabled = next
    saving.value = item.key
    note.value = ''
    noteBad.value = false
    try {
      const res = await bff.post<NotifyReply>('/SProUsers/notifySettingsUpdate', {
        key: item.key,
        enabled: next
      })
      if (res?.code === 1) {
        apply(res.data)
        note.value = res.msg || '已保存'
        return
      }
      item.enabled = next === 1 ? 0 : 1
      note.value = res?.msg || '没保存上，再试一次'
      noteBad.value = true
    } finally {
      saving.value = ''
    }
  }

  return { groups, total, loading, loaded, note, noteBad, saving, load, toggle }
}