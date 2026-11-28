/**
 * 「编辑资料」的取数与动作，对齐 App `pages/user/useredit.vue`（type=setInfo）：
 *  - 读：`SProUsers/userStatus`（screenName / introduce / url / userBg / avatar）
 *        + `SProUsers/userInfo{key}`（lvrz / lvrzName，userStatus 不回这两项，页面不展示故不取）
 *  - 认证状态与开关：`useIdentify()`（`identifyStatus`）+ `useAppInfo()`（站点开关），本文件不重复取
 *  - 写：`SProUsers/userEdit?params=…`（App 用 GET，实测 GET/POST 都能写，这里跟 App 一样走 GET）
 *  - 头像：`/api/upload` 带 scene=profile，成功后立刻保存（App 上传完直接调 userEdit）
 */

import { useImageUpload } from '~/composables/useImageUpload'
import { identifyLabel, useIdentify } from '~/composables/useIdentify'

export type Gender = 'bm' | 'man' | 'woman'

export const NAME_MAX = 10
export const INTRO_MAX = 200
export const INTRO_MAX_LINES = 5

export const GENDERS: { value: Gender; label: string }[] = [
  { value: 'bm', label: '不展示' },
  { value: 'man', label: '男' },
  { value: 'woman', label: '女' },
]

/** App `normUrl`：空值一律当 bm（不展示） */
function normGender(value: unknown): Gender {
  const v = String(value ?? '')
  return v === 'man' || v === 'woman' ? v : 'bm'
}

/** App `normalizeIntroduce`：先截 200 字，再截到 5 行 */
function normalizeIntro(value: unknown): string {
  let text = value == null ? '' : String(value)
  if (text.length > INTRO_MAX) text = text.slice(0, INTRO_MAX)
  const lines = text.split('\n')
  return lines.length > INTRO_MAX_LINES ? lines.slice(0, INTRO_MAX_LINES).join('\n') : text
}

interface UserStatusRaw {
  uid?: number
  name?: string
  screenName?: string
  introduce?: string
  url?: string
  userBg?: string
  avatar?: string
}

export async function useProfileEdit() {
  const auth = useAuth()
  const bff = useBff()
  const uploader = useImageUpload()
  const feedback = useFeedback()
  const appInfo = useAppInfo()
  const identify = useIdentify()

  const name = ref('')
  const intro = ref('')
  const gender = ref<Gender>('bm')
  const avatar = ref('')
  /** 只有本次真的换了头像才提交 avatar（App useredit.vue: userEdit() 里 `avatarNew != ''` 才带） */
  const avatarNew = ref('')
  const bg = ref('')

  const origName = ref('')
  const origIntro = ref('')
  const origGender = ref<Gender>('bm')

  const loaded = ref(false)
  const saving = ref(false)
  const uploading = ref(false)

  const meta = await useAsyncData('profile-edit', async () => {
    const [status] = await Promise.all([
      bff.get<{ code: number; data?: UserStatusRaw }>('/SProUsers/userStatus'),
      identify.load(),
    ])
    return status
  }, { watch: [() => auth.user?.uid] })

  const status = computed(() => meta.data.value?.data ?? null)
  /** 取数中 / 取数失败分开：失败不能伪装成「一直在加载」，页面要给出重试 */
  const pending = computed(() => meta.status.value === 'pending')
  const failed = computed(() => meta.status.value === 'error' || (meta.status.value === 'success' && !status.value))

  /** 认证行开关：App `applyIdentifyVisibility` 口径（个人缺省关、蓝V缺省开） */
  const showConsumer = computed(() => Number(appInfo.app.value?.switchConsumerIdentify ?? 0) === 1)
  const showCompany = computed(() => Number(appInfo.app.value?.switchCompanyIdentify ?? 1) === 1)

  function syncOrig() {
    origName.value = name.value
    origIntro.value = intro.value
    origGender.value = gender.value
  }

  function apply() {
    const d = status.value
    if (!d) return
    name.value = String(d.screenName || d.name || '')
    intro.value = String(d.introduce || '')
    gender.value = normGender(d.url)
    avatar.value = String(d.avatar || '')
    bg.value = String(d.userBg || '')
    syncOrig()
    loaded.value = true
  }

  watch(status, apply, { immediate: true })

  const dirty = computed(
    () => loaded.value && (name.value !== origName.value || intro.value !== origIntro.value || gender.value !== origGender.value),
  )
  const introOverLines = computed(() => intro.value.split('\n').length > INTRO_MAX_LINES)
  /** 认证状态没取回来就不列行：列个「未认证」会把取数失败说成用户没认证 */
  const verifyRows = computed(() => {
    const rows: { key: string; label: string; value: string; muted: boolean }[] = []
    if (!identify.loaded.value) return rows
    if (showConsumer.value) {
      rows.push({
        key: 'consumer',
        label: '实名认证',
        value: identifyLabel(identify.consumer.value, '已实名'),
        muted: identify.consumer.value === 0,
      })
    }
    if (showCompany.value) {
      rows.push({
        key: 'company',
        label: '蓝V认证',
        value: identifyLabel(identify.company.value, '已认证'),
        muted: identify.company.value === 0,
      })
    }
    return rows
  })

  /** App `userEdit()`：名字超 10 字 / 含空白 → 拦下；简介按 200 字 5 行规整 */
  function validate(): string {
    if (name.value.length > NAME_MAX) return '昵称太长了'
    if (/\s/.test(name.value)) return '昵称不能包含空格'
    return ''
  }

  async function save(silent = false) {
    if (saving.value) return false
    const bad = validate()
    if (bad) {
      feedback.note.value = bad
      return false
    }
    saving.value = true
    try {
      // 与 App 的 removeObjectEmptyKey 同义：值为空的字段不提交，避免把已有资料清空
      const params: Record<string, string> = {}
      if (name.value) params.screenName = name.value
      if (intro.value) params.introduce = normalizeIntro(intro.value)
      if (gender.value) params.url = gender.value
      if (avatarNew.value) params.avatar = avatarNew.value
      const res = await bff.get<{ code: number; msg?: string }>('/SProUsers/userEdit', { params: JSON.stringify(params) })
      if (res?.code === 1) {
        intro.value = params.introduce ?? intro.value
        avatarNew.value = ''
        syncOrig()
        await auth.refresh()
        if (!silent) feedback.note.value = '保存好了'
        return true
      }
      feedback.note.value = res?.msg || '没保存上'
      return false
    } finally {
      saving.value = false
    }
  }

  /** 头像：上传到 upload/full（scene=profile），拿到地址后立刻保存，与 App 一致 */
  async function uploadAvatar(file: File) {
    if (uploading.value) return
    uploading.value = true
    try {
      const { url, error } = await uploader.upload(file, 'profile')
      if (!url) {
        feedback.note.value = error || '头像没传上去'
        return
      }
      avatar.value = url
      avatarNew.value = url
      const ok = await save(true)
      feedback.note.value = ok ? '头像换好了' : '头像传上去了，但资料没保存上'
    } finally {
      uploading.value = false
    }
  }

  /**
   * 背景图：App 是独立页 `pages/user/userBg.vue`，上传后单独提交 `userBg`（不带其它字段），
   * 所以这里也只发 userBg，避免顺带覆盖昵称/简介。
   */
  async function uploadBg(file: File) {
    if (uploading.value) return
    uploading.value = true
    try {
      const { url, error } = await uploader.upload(file, 'profile')
      if (!url) {
        feedback.note.value = error || '背景图没传上去'
        return
      }
      const res = await bff.get<{ code: number; msg?: string }>('/SProUsers/userEdit', {
        params: JSON.stringify({ userBg: url })
      })
      if (res?.code !== 1) {
        feedback.note.value = res?.msg || '背景图没保存上'
        return
      }
      bg.value = url
      await auth.refresh()
      feedback.note.value = '背景图换好了'
    } finally {
      uploading.value = false
    }
  }

  return {
    loaded,
    pending,
    failed,
    reload: () => meta.refresh(),
    saving,
    uploading,
    name,
    intro,
    gender,
    avatar,
    bg,
    dirty,
    introOverLines,
    verifyRows,
    /** 保存提示 / 取数提示同一条：两处各显一行会把同一次失败说两遍 */
    note: computed(() => feedback.note.value || identify.note.value),
    busy: feedback.busy,
    save,
    uploadAvatar,
    uploadBg,
  }
}