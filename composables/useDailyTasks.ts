/** 每日任务：`task/taskList` 取分组，`task/taskClaim` 领取（带 claimSign）。 */

interface TaskItem {
  taskKey: string
  title: string
  description?: string
  status?: string | number
  progress?: number
  max?: number
  claimableCount?: number
  rewards?: { type?: string | number; amount?: number; num?: number }[]
  jump?: { type?: string; value?: string }
}

interface TaskGroup {
  group: string
  title: string
  tasks: TaskItem[]
}

const STATUS_CLAIMABLE = 'claimable'

/** 可领判定照 App `pages/user/task.vue`：优先看 claimableCount，其次看 status */
export function taskClaimable(task: TaskItem): boolean {
  const count = Number(task.claimableCount ?? NaN)
  if (!Number.isNaN(count)) return count > 0
  return String(task.status ?? '').toLowerCase() === STATUS_CLAIMABLE
}

export function useDailyTasks() {
  const auth = useAuth()
  const bff = useBff()

  const groups = ref<TaskGroup[]>([])
  const loading = ref(false)
  const loaded = ref(false)
  const note = ref('')
  const busyKey = ref('')

  async function load() {
    if (!auth.logged) return
    loading.value = true
    try {
      const res = await bff.get<{ code: number; msg?: string; data?: { groups?: TaskGroup[] } }>('/task/taskList', {})
      if (res?.code !== 1) {
        note.value = res?.msg || '任务没取回来，待会儿再试'
        return
      }
      note.value = ''
      groups.value = (res.data?.groups || [])
        .map((g) => ({ group: String(g.group || ''), title: g.title || '任务', tasks: (g.tasks || []).filter((t) => t?.taskKey) }))
        .filter((g) => g.tasks.length > 0)
    } finally {
      loading.value = false
      loaded.value = true
    }
  }

  async function claim(task: TaskItem) {
    if (busyKey.value || !taskClaimable(task)) return
    busyKey.value = task.taskKey
    try {
      const res = await bff.post<{ code: number; msg?: string }>('/task/taskClaim', {
        taskKey: task.taskKey,
        ...buildClaimSign(Number(auth.user?.uid || 0), task.taskKey)
      })
      note.value = res?.msg || (res?.code === 1 ? '领取成功' : '领取失败')
      if (res?.code === 1) await Promise.all([load(), auth.refresh()])
    } finally {
      busyKey.value = ''
    }
  }

  return { groups, loading, loaded, note, busyKey, load, claim }
}