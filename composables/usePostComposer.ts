/**
 * 发帖/改帖的数据与提交逻辑。页面只负责表单呈现与跳转，正文编辑器在
 * `components/compose/PostEditor.vue`；App 对应 `pages/edit/addPost.vue`。
 */
import type { StarList, StarPost, StarSection } from '~/types/starpro'
import { isEditorEmpty, editorSource, trimEmptyParagraphs } from '~/utils/postEditor'

export function usePostComposer() {
  const api = useBff()
  const route = useRoute()
  const editId = Number(route.query.id || 0)

  const sections = ref<StarSection[]>([])
  const draft = ref<StarPost | null>(null)
  const section = ref(Number(route.query.section) || 0)
  const title = ref('')
  const html = ref('')
  const initialHtml = ref('')
  const loadNote = ref('')
  const msg = ref('')
  const busy = ref(false)
  const loading = ref(true)

  /** App 圈子选择页 `section.vue:188-193`：limit 50 / page 1 */
  async function loadSections() {
    const res = await api.get<StarList<StarSection>>('/SProForum/sectionList', { limit: 50, page: 1 })
    sections.value = res?.code === 1 ? res.data || [] : []
  }

  /** App `addPost.vue:1085-1130` 的 postInfoForum 回填标题/正文/圈子 */
  async function loadDraft() {
    if (!editId) return
    const res = await api.get<{ code: number; msg?: string; data?: StarPost }>('/SProForum/postInfo', { id: editId })
    if (res?.code !== 1 || !res.data) {
      loadNote.value = '这条帖子没取回来，可能已经删了。'
      return
    }
    draft.value = res.data
    title.value = res.data.title || ''
    html.value = String(res.data.text || '')
    initialHtml.value = editorSource(res.data.text)
    section.value = Number(res.data.section) || section.value
  }

  async function load() {
    loading.value = true
    try {
      await Promise.all([loadSections(), loadDraft()])
    } finally {
      loading.value = false
    }
  }

  const editedSectionName = computed(
    () => draft.value?.sectionJson?.name || sections.value.find((s) => s.id === section.value)?.name || '原圈子'
  )

  /** App 发帖校验「正文非空 + 选了圈子」；编辑另加标题非空（editForum:1585） */
  const canSubmit = computed(
    () => Boolean(section.value) && !isEditorEmpty(html.value) && (!editId || Boolean(title.value.trim()))
  )

  const submitLabel = computed(() => (busy.value ? '处理中' : editId ? '保存' : '发出去'))

  /** App `postForum`：正文所有换行编码成 `||rn||` */
  function payloadText(raw: string): string {
    return trimEmptyParagraphs(raw).replace(/\r\n/g, '||rn||').replace(/\n/g, '||rn||')
  }

  async function submit(draftMode: boolean): Promise<boolean> {
    if (busy.value || !canSubmit.value) return false
    busy.value = true
    msg.value = ''
    try {
      const body = { title: title.value.trim(), text: payloadText(html.value), isMd: 0 }
      const res = editId
        ? await api.post<{ code: number; msg?: string }>('/SProForum/edit', { ...body, id: editId })
        : await api.post<{ code: number; msg?: string }>('/SProForum/post', {
            ...body,
            isDraft: draftMode ? 1 : 0,
            section: section.value
          })
      if (res?.code !== 1) {
        msg.value = res?.msg || '没发出去，再试一次。'
        return false
      }
      if (draftMode) {
        msg.value = res?.msg || '已保存到草稿箱'
        return true
      }
      await navigateTo(editId ? (draft.value?.isDraft ? '/me/drafts' : `/post/${editId}`) : '/')
      return true
    } finally {
      busy.value = false
    }
  }

  return {
    editId,
    sections,
    draft,
    section,
    title,
    html,
    initialHtml,
    loadNote,
    msg,
    busy,
    loading,
    editedSectionName,
    canSubmit,
    submitLabel,
    load,
    submit
  }
}
