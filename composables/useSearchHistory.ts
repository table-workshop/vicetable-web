/**
 * 搜索历史 —— 对齐 App `pages/contents/search.vue:1289-1363`。
 * 只存本机 localStorage（键名与 App 一致 `searchHistory`），最多 10 条，
 * 重复关键词提到最前；折叠时显示 8 条，展开后最多 21 条。
 * localStorage 只有浏览器有，`load()` 必须由页面在 onMounted 里调用。
 */
const KEY = 'searchHistory'
const MAX = 10
/** App `historyCollapsedCount = 3 * 3`：超过 9 条才折成 8 条 + 展开按钮 */
const COLLAPSED_LIMIT = 9
const COLLAPSED_VISIBLE = 8
const EXPANDED = 21

export function useSearchHistory() {
  const items = ref<string[]>([])
  const editing = ref(false)
  const expanded = ref(false)

  const visible = computed(() => {
    if (expanded.value || editing.value) return items.value.slice(0, EXPANDED)
    if (items.value.length > COLLAPSED_LIMIT) return items.value.slice(0, COLLAPSED_VISIBLE)
    return items.value
  })
  const hasMore = computed(() => !expanded.value && !editing.value && items.value.length > COLLAPSED_LIMIT)

  function load() {
    if (!import.meta.client) return
    try {
      const raw = localStorage.getItem(KEY)
      const list: unknown = raw ? JSON.parse(raw) : []
      items.value = Array.isArray(list)
        ? list.filter((item): item is string => typeof item === 'string').slice(0, MAX)
        : []
    } catch {
      items.value = []
    }
  }

  function persist() {
    if (!import.meta.client) return
    try {
      localStorage.setItem(KEY, JSON.stringify(items.value))
    } catch {
      /* 隐私模式/配额满：历史存不下不影响搜索本身 */
    }
  }

  function add(keyword: string) {
    const text = keyword.trim()
    if (!text) return
    items.value = [text, ...items.value.filter((item) => item !== text)].slice(0, MAX)
    persist()
  }

  function remove(index: number) {
    items.value.splice(index, 1)
    persist()
    if (!items.value.length) editing.value = false
  }

  function clearAll() {
    if (!window.confirm('确定要清空所有搜索记录吗？')) return
    items.value = []
    try {
      localStorage.removeItem(KEY)
    } catch {
      /* 同上：存储不可用时只清内存副本 */
    }
    editing.value = false
    expanded.value = false
  }

  function startEdit() {
    editing.value = true
    expanded.value = true
  }

  function endEdit() {
    editing.value = false
    expanded.value = false
  }

  function expand() {
    expanded.value = true
  }

  return { items, editing, expanded, visible, hasMore, load, add, remove, clearAll, startEdit, endEdit, expand }
}
