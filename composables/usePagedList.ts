/**
 * 列表分页的共用骨架：首屏取第一页、滚到底加载下一页、失败给一句提示。
 *
 * 各页面只提供「第 N 页怎么取」这一件事；页码、是否还有更多、在途状态都由这里管，
 * 免得每个列表页再抄一遍 page/loading/done 三件套。
 *
 * 关键约定（与 App 一致）：上游不返回 total，只能按「这一页是否满页」判断还有没有下一页。
 */
export function usePagedList<T>(opts: {
  /** 取数身份：登录态、uid、筛选条件变化时自动重取；变化中在途的结果会被丢弃 */
  key: MaybeRefOrGetter<string | number>
  /** 第 page 页（从 1 开始）的取数；返回 null 表示失败（提示由 fetch 自己给） */
  fetch: (page: number) => Promise<{ rows: T[]; msg?: string } | null>
  pageSize: number
  /** 首次加载是否要等登录；未登录时保持空列表 */
  enabled?: MaybeRefOrGetter<boolean>
}) {
  const items = ref<T[]>([]) as Ref<T[]>
  const page = ref(0)
  const loading = ref(false)
  const done = ref(false)
  const loaded = ref(false)
  const note = ref('')

  let seq = 0

  const enabled = () => (opts.enabled === undefined ? true : Boolean(toValue(opts.enabled)))

  /**
   * 从头取（首次进入、筛选变化、删除后重取）。
   * 失败（返回 null 或带 msg）时保留原列表：清空再取失败会把一次网络抖动变成「这里什么都没有」。
   */
  async function reload() {
    const mine = ++seq
    const prevRows = items.value
    const prevPage = page.value
    const prevDone = done.value
    items.value = []
    loaded.value = false
    note.value = ''
    if (!enabled()) {
      page.value = 0
      done.value = false
      loaded.value = true
      return
    }
    loading.value = true
    try {
      const res = await opts.fetch(1)
      if (mine !== seq) return
      loaded.value = true
      if (!res || res.msg) {
        items.value = prevRows
        page.value = prevPage
        done.value = prevDone
        note.value = res?.msg || '列表没取回来，待会儿再试'
        return
      }
      page.value = 1
      done.value = res.rows.length < opts.pageSize
      items.value = res.rows
    } finally {
      if (mine === seq) loading.value = false
    }
  }

  /** 加载下一页（满页才继续）；这一页失败不推进页码，也不把「没取回来」当成「到底了」 */
  async function more() {
    if (!enabled() || loading.value || done.value || page.value === 0) return
    const mine = seq
    loading.value = true
    try {
      const res = await opts.fetch(page.value + 1)
      if (mine !== seq) return
      if (!res) {
        note.value = '列表没取回来，待会儿再试'
        return
      }
      if (res.msg) {
        note.value = res.msg
        return
      }
      items.value = items.value.concat(res.rows)
      page.value += 1
      done.value = res.rows.length < opts.pageSize
    } finally {
      if (mine === seq) loading.value = false
    }
  }

  /** 删掉一行（不重取整页，保留当前位置） */
  function drop(predicate: (row: T) => boolean) {
    items.value = items.value.filter((row) => !predicate(row))
  }

  if (opts.key !== undefined) {
    watch(
      () => toValue(opts.key),
      () => void reload()
    )
  }

  /** page 供调用方判断「这份列表还没取过首屏」用（`useSearch` 切页签时靠它补首屏） */
  return { items, page, loading, done, loaded, note, reload, more, drop }
}