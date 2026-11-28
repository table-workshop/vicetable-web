<template>
  <main>
    <section class="page-head">
      <div class="container">
        <p class="crumb"><NuxtLink to="/">首页</NuxtLink> / {{ editId ? '改帖' : '发帖' }}</p>
        <h1>{{ editId ? '改这一帖' : '起一帖' }}</h1>
        <p class="page-head__lead">
          {{ editId ? '改标题和正文，保存后回去。' : '标题写清这一帖在讲什么，正文随便写，选一个圈子发出去。' }}
        </p>
      </div>
    </section>

    <section class="section">
      <div class="container compose">
        <div v-if="!logged" class="reply__gate">
          先<NuxtLink to="/login">登录</NuxtLink>，回来再写。
        </div>

        <p v-else-if="loadNote" class="compose__msg">{{ loadNote }}</p>

        <form v-else class="compose__card" @submit.prevent="submit(false)">
          <div v-if="editId" class="compose__row">
            <span class="compose__label">圈子</span>
            <p class="compose__note">{{ editedSectionName }}（发布后不改圈子）</p>
          </div>

          <div v-else class="compose__row">
            <label class="compose__label" for="c-section">圈子</label>
            <select id="c-section" v-model.number="section" class="compose__field">
              <option :value="0" disabled>选一个圈子</option>
              <option v-for="s in sections" :key="s.id" :value="s.id">{{ s.name }}</option>
            </select>
          </div>

          <div class="compose__row">
            <label class="compose__label" for="c-title">标题</label>
            <input
              id="c-title"
              v-model="title"
              class="compose__field"
              maxlength="80"
              placeholder="一句话说清这帖在讲什么"
            />
          </div>

          <div class="compose__row">
            <label class="compose__label" for="c-text">正文</label>
            <textarea
              id="c-text"
              v-model="text"
              class="compose__field compose__text"
              placeholder="写点具体的：情报、经验、问题都行。"
            />
          </div>

          <div class="compose__row">
            <span class="compose__label">图片</span>
            <div class="compose__pics">
              <figure v-for="(pic, i) in pics" :key="pic" class="compose__pic">
                <img :src="pic" alt="" loading="lazy" />
                <button
                  type="button"
                  class="compose__picdel"
                  :aria-label="`删掉第 ${i + 1} 张图`"
                  @click="removePic(i)"
                >
                  ×
                </button>
              </figure>
              <label v-if="pics.length < MAX_PICS" class="compose__add">
                <input type="file" accept="image/*" multiple hidden :disabled="uploading" @change="onPick" />
                {{ uploading ? '上传中…' : `加图片 ${pics.length}/${MAX_PICS}` }}
              </label>
            </div>
          </div>

          <p class="compose__hint">图片跟在正文后面发出去；单张不超过 10MB，最多 {{ MAX_PICS }} 张。</p>

          <div class="compose__foot">
            <span class="compose__left">
              <NuxtLink v-if="!editId" class="compose__draftlink" to="/me/drafts">草稿箱</NuxtLink>
              <span v-if="msg" class="compose__msg">{{ msg }}</span>
            </span>
            <button
              v-if="!editId"
              type="button"
              class="pill pill--quiet"
              :disabled="busy || !canSubmit"
              @click="submit(true)"
            >
              存草稿
            </button>
            <button type="submit" class="pill pill--fill" :disabled="busy || uploading || !canSubmit">
              {{ submitLabel }}
            </button>
          </div>
        </form>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import type { StarList, StarPost, StarSection } from '~/types/starpro'
import { richToText } from '~/utils/richText'

const api = useBff()
// vt_token 是 httpOnly，useCookie 读不到；登录态统一从 useAuth() 取
const auth = useAuth()
const logged = computed(() => auth.logged)

const route = useRoute()
const editId = Number(route.query.id || 0)

const { data: sections } = await useAsyncData('compose-sections', async () => {
  // 与 App 圈子选择页 pages/forum/section.vue:188-193 同款：limit 50 / page 1
  const res = await api.get<StarList<StarSection>>('/SProForum/sectionList', { limit: 50, page: 1 })
  return res?.code === 1 ? res.data : []
})

// 编辑草稿：App pages/edit/addPost.vue:1085-1130 的 postInfoForum 回填标题/正文/圈子
const { data: draft } = await useAsyncData('compose-draft-' + editId, async () => {
  if (!editId) return null
  const res = await api.get<{ code: number; msg?: string; data?: StarPost }>('/SProForum/postInfo', {
    id: editId
  })
  return res?.code === 1 ? res.data ?? null : null
})

/** 一条帖最多几张图：与 App 发帖编辑器的图片上限一致（9 宫格） */
const MAX_PICS = 9

const section = ref(Number(route.query.section) || 0)
const title = ref('')
const text = ref('')
const pics = ref<string[]>([])
const busy = ref(false)
const uploading = ref(false)
const msg = ref('')
const loadNote = ref('')

const uploader = useImageUpload()

/**
 * 编辑保护。网页端只有一个纯文本框，没有富文本编辑器：
 * 带视频 / 链接 / [hide]/[vip]/[file]/[music] 区块的帖子，改一次保存就只剩纯文字（结构被抹掉）。
 * 允许的只有 `<p>`、`<br>`、普通 `<img>` —— 这几样能无损地在「文本 + 图片列表」之间来回转。
 */
function canEditInWeb(raw: string): boolean {
  const html = String(raw || '')
  const tags = html.match(/<\/?[a-zA-Z][a-zA-Z0-9]*/g) || []
  if (tags.some((t) => !/^<\/?(p|br|img)$/i.test(t))) return false
  // App 的视频 / 音频 / 文件占位都是 alt="…|type=…" 的 <img>，删了就没了
  if (/<img\b[^>]*\balt\s*=\s*"[^"]*\btype\s*=/i.test(html)) return false
  if ((html.match(/<img\b/gi) || []).length > MAX_PICS) return false
  if (/\[(hide|vip|file|music|link)\]/i.test(html)) return false
  // 只有图片没有字的帖子，网页表单提交不出去（正文必填），不如直接挡在门外
  return richToText(html.replace(/<img\b[^>]*>/gi, '')).length > 0
}

/** 把正文里的 `<img src>` 抽回图片列表，剩下的按 App decodeBlockText 转纯文本 */
function takeImages(raw: string): { plain: string; pics: string[] } {
  const found: string[] = []
  const rest = String(raw || '').replace(/<img\b[^>]*>/gi, (tag) => {
    const m = tag.match(/\bsrc\s*=\s*("([^"]*)"|'([^']*)')/i)
    const src = (m?.[2] ?? m?.[3] ?? '').trim()
    if (/^(https?:\/\/|\/)/i.test(src)) found.push(src)
    return ''
  })
  return { plain: richToText(rest), pics: found }
}

if (editId) {
  if (draft.value) {
    const raw = String(draft.value.text || '')
    if (!canEditInWeb(raw)) {
      loadNote.value = '这帖带视频、链接或隐藏内容，网页端改会把它们抹掉，请到 App 里改。'
    } else {
      const parsed = takeImages(raw)
      title.value = draft.value.title || ''
      text.value = parsed.plain
      pics.value = parsed.pics.slice(0, MAX_PICS)
      section.value = Number(draft.value.section) || 0
    }
  } else {
    loadNote.value = '这条草稿没取回来，可能已经删了。'
  }
}

const editedSectionName = computed(
  () =>
    draft.value?.sectionJson?.name ||
    sections.value?.find((s) => s.id === section.value)?.name ||
    '原圈子'
)

/** App 的发布校验只有「正文非空 + 选了圈子」；编辑另加标题非空（editForum:1585） */
const canSubmit = computed(
  () => Boolean(section.value) && Boolean(text.value.trim()) && (!editId || Boolean(title.value.trim()))
)

const submitLabel = computed(() => (busy.value ? '处理中' : editId ? '保存' : '发出去'))

/**
 * 正文转成上游认识的 HTML。表单是纯文本，所以先转义 `& < >`；
 * 换行直接写 `<br />`（`renderRich` 只对「整段无标签」的旧帖做这个转换，带图后就不能指望它）。
 * 图片按 App 的样式跟在正文后面：`<p><img src="…" alt="" /></p>`。
 */
function bodyHtml(): string {
  const base = text.value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r\n/g, '\n')
    .replace(/\n/g, '<br />')
  const imgs = pics.value.map((u) => `<p><img src="${u}" alt="" /></p>`).join('')
  return (base + imgs).trim()
}

async function onPick(ev: Event) {
  const input = ev.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (!files.length || uploading.value) return

  const room = MAX_PICS - pics.value.length
  if (room <= 0) return
  uploading.value = true
  msg.value = ''
  try {
    for (const file of files.slice(0, room)) {
      if (!file.type.startsWith('image/')) {
        msg.value = '只收图片'
        continue
      }
      const out = await uploader.upload(file, 'post')
      if (out.error) {
        msg.value = out.error
        continue
      }
      pics.value.push(out.url)
    }
    if (files.length > room) msg.value = `最多 ${MAX_PICS} 张图`
  } finally {
    uploading.value = false
  }
}

function removePic(index: number) {
  pics.value.splice(index, 1)
}

useHead({ title: (editId ? '改帖' : '起一帖') + ' · ViceTable' })

async function submit(draftMode: boolean) {
  if (busy.value || !canSubmit.value) return
  busy.value = true
  msg.value = ''
  try {
    // App pages/edit/addPost.vue:1472-1484：正文是 HTML（换行 `||rn||` 只用于纯文本帖，这里直接写 br）
    const body = {
      title: title.value.trim(),
      text: bodyHtml(),
      isMd: 0
    }
    const res = editId
      ? // App editForum:1622-1628：只发 id/title/text/isMd，圈子不可改
        await api.post<{ code: number; msg?: string }>('/SProForum/edit', { ...body, id: editId })
      : await api.post<{ code: number; msg?: string }>('/SProForum/post', {
          ...body,
          isDraft: draftMode ? 1 : 0,
          section: section.value
        })
    if (res?.code !== 1) {
      msg.value = res?.msg || '没发出去，再试一次。'
      return
    }
    if (draftMode) {
      // App postForum 草稿成功：留在原地，提示已保存
      msg.value = res?.msg || '已保存到草稿箱'
      return
    }
    await navigateTo(
      editId ? (draft.value?.isDraft ? '/me/drafts' : `/post/${editId}`) : '/'
    )
  } finally {
    busy.value = false
  }
}
</script>