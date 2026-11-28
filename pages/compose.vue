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
            <button type="submit" class="pill pill--fill" :disabled="busy || !canSubmit">
              {{ busy ? '处理中' : editId ? '保存' : '发出去' }}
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

const section = ref(Number(route.query.section) || 0)
const title = ref('')
const text = ref('')
const busy = ref(false)
const msg = ref('')
const loadNote = ref('')

if (editId) {
  if (draft.value) {
    title.value = draft.value.title || ''
    text.value = richToText(draft.value.text || '')
    section.value = Number(draft.value.section) || 0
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

useHead({ title: (editId ? '改帖' : '起一帖') + ' · ViceTable' })

async function submit(draftMode: boolean) {
  if (busy.value || !canSubmit.value) return
  busy.value = true
  msg.value = ''
  try {
    // App pages/edit/addPost.vue:1472-1484：换行编码 ||rn||
    const body = {
      title: title.value.trim(),
      text: text.value.replace(/\r?\n/g, '||rn||').trim(),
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