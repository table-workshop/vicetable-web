<template>
  <main>
    <section class="page-head">
      <div class="container">
        <PageCrumb :items="[{ label: '首页', to: '/' }, { label: editId ? '改帖' : '发帖' }]" />
        <h1>{{ editId ? '改这一帖' : '起一帖' }}</h1>
        <p class="page-head__lead">
          {{ editId ? '改标题和正文，保存后回去。' : '标题写清这一帖在讲什么，正文可以放图片、视频、音乐、附件和隐藏内容。' }}
        </p>
      </div>
    </section>

    <section class="section">
      <div class="container compose">
        <div v-if="!logged" class="reply__gate">
          先<NuxtLink to="/login">登录</NuxtLink>，回来再写。
        </div>

        <p v-else-if="loading" class="compose__msg">正在取帖子…</p>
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
              <optgroup v-for="group in sectionGroups" :key="group.parent.id" :label="group.parent.name">
                <option v-for="s in group.subList" :key="s.id" :value="s.id">{{ s.name }}</option>
              </optgroup>
            </select>
            <p class="compose__note">{{ sectionPath || '选择类型下的具体圈子。' }}</p>
          </div>

          <div class="compose__row">
            <label class="compose__label" for="c-title">标题</label>
            <input
              id="c-title"
              v-model="title"
              class="compose__field"
              maxlength="80"
              :placeholder="editId ? '改一个更准确的标题' : '一句话说清这帖在讲什么'"
            />
          </div>

          <div class="compose__row">
            <span class="compose__label">正文</span>
            <ComposePostEditor
              :initial="initialHtml"
              placeholder="写点具体的：情报、经验、问题都行。"
              @update="html = $event"
              @note="msg = $event"
            />
          </div>

          <p class="compose__hint">
            工具栏可加粗、改字号/颜色、对齐、列表、缩进、行高与分割线；插入图片、视频、音乐、附件、链接、回复可见、会员可见；支持 @ 与表情。
          </p>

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
              <AppIcon name="bookmark" :size="15" />存草稿
            </button>
            <button type="submit" class="pill pill--fill" :disabled="busy || !canSubmit">
              <AppIcon name="send" :size="15" />{{ submitLabel }}
            </button>
          </div>
        </form>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
const auth = useAuth()
const logged = computed(() => auth.logged)
const { editId, sections, section, title, html, initialHtml, loadNote, msg, busy, loading, editedSectionName, canSubmit, submitLabel, load, submit } =
  usePostComposer()

/** sectionList 是扁平数组：page 记录类型，子项 parent 指向它；只把子项作为可发布的圈子。 */
const sectionGroups = computed(() =>
  sections.value
    .filter((s) => Number(s.parent) === 0)
    .map((parent) => ({
      parent,
      subList: sections.value.filter((s) => Number(s.parent) === parent.id)
    }))
    .filter((group) => group.subList.length > 0)
)

const sectionPath = computed(() => {
  const current = sections.value.find((s) => s.id === section.value)
  if (!current) return ''
  const parent = sections.value.find((s) => s.id === Number(current.parent))
  return parent ? `${parent.name} / ${current.name}` : current.name
})

await load()

useHead({ title: (editId ? '改帖' : '起一帖') + ' · ViceTable' })
</script>
