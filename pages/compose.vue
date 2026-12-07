<template>
  <main>
    <section class="page-head page-head--editor page-head--editor-wide">
      <div class="container">
        <PageCrumb :items="crumbs" />
        <h1>{{ editId ? '改这一帖' : '起一帖' }}</h1>
        <p class="page-head__lead">
          {{ editId ? '改标题和正文，保存后回去。' : '把想法写清楚。标题、正文和附件都在这一页完成。' }}
        </p>
      </div>
    </section>

    <section class="section">
      <div class="container compose-page compose-page--editor">
        <div v-if="!logged" class="reply__gate">
          先<NuxtLink to="/login">登录</NuxtLink>，回来再写。
        </div>

        <p v-else-if="loading" class="compose-msg">正在取帖子…</p>
        <p v-else-if="loadNote" class="compose-msg">{{ loadNote }}</p>

        <form v-else class="compose-layout" @submit.prevent="submit(false)">
          <aside class="editor-toolrail" aria-label="正文工具">
            <div id="compose-toolbar" />
          </aside>

          <div class="compose-main">
            <section class="compose-titlecard">
              <label class="compose-eyebrow" for="c-title">标题</label>
              <input
                id="c-title"
                v-model="title"
                class="compose-titleinput"
                maxlength="80"
                :placeholder="editId ? '改一个更准确的标题' : '一句话说清这帖在讲什么'"
              />
              <p class="compose-titlehint">标题会显示在主题列表和圈子首页，尽量具体。</p>
            </section>

            <section class="compose-pane">
              <header class="compose-pane__head">
                <div class="compose-pane__heading">
                  <span class="compose-eyebrow">正文</span>
                  <span class="compose-pane__desc">支持格式、图片、视频、音乐、附件与可见性</span>
                </div>
                <span class="compose-pane__meta">鼠标选中文字后使用工具栏</span>
              </header>
              <ComposePostEditor
                :initial="initialHtml"
                placeholder="写点具体的：情报、经验、问题都行。"
                toolbar-side
                @update="html = $event"
                @note="msg = $event"
              />
            </section>

          </div>

          <aside class="compose-side">
            <section class="compose-sidecard">
              <h2 class="compose-sidecard__title">发布设置</h2>
              <div v-if="editId" class="compose-sidecard__body">
                <p class="compose-sidelabel">圈子</p>
                <p class="compose-sectionname">{{ editedSectionName }}</p>
                <p class="compose-sidehint">发布后不能改圈子。</p>
              </div>
              <div v-else class="compose-sidecard__body">
                <label class="compose-sidelabel" for="c-section">发布到</label>
                <AppSelect
                  id="c-section"
                  :model-value="section"
                  :options="sectionOptions"
                  placeholder="选择类型下的圈子"
                  aria-label="发布到"
                  @update:model-value="value => section = Number(value)"
                />
                <p class="compose-sectionpath" :class="{ 'is-empty': !sectionPath }">
                  {{ sectionPath || '先选类型，再选类型下的圈子。' }}
                </p>
              </div>
            </section>

            <section class="compose-sidecard compose-sidecard--tips">
              <h2 class="compose-sidecard__title">发帖提示</h2>
              <ul class="compose-tips">
                <li>标题写清主题，正文可以分点、加图和引用。</li>
                <li>图片、视频、音乐和附件从正文工具栏插入。</li>
                <li>回复可见、会员可见会作为正文块插入。</li>
              </ul>
              <NuxtLink v-if="!editId" class="compose-sidecard__link" to="/me/drafts">
                去草稿箱看看已保存的内容
              </NuxtLink>
            </section>

            <div class="compose-publish">
              <p v-if="msg" class="compose-publish__msg">{{ msg }}</p>
              <button type="submit" class="pill pill--fill compose-publish__main" :disabled="busy || !canSubmit">
                <AppIcon name="send" :size="15" />{{ submitLabel }}
              </button>
              <button
                v-if="!editId"
                type="button"
                class="pill pill--quiet compose-publish__draft"
                :disabled="busy || !canSubmit"
                @click="submit(true)"
              >
                <AppIcon name="bookmark" :size="15" />存草稿
              </button>
            </div>
          </aside>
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

const sectionOptions = computed(() =>
  sectionGroups.value.flatMap((group) =>
    group.subList.map((section) => ({
      value: section.id,
      label: section.name,
      group: group.parent.name,
    }))
  )
)

const sectionPath = computed(() => {
  const current = sections.value.find((s) => s.id === section.value)
  if (!current) return ''
  const parent = sections.value.find((s) => s.id === Number(current.parent))
  return parent ? `${parent.name} / ${current.name}` : current.name
})

/** 改了圈子名或从圈子页带 section 进来时，面包屑要落到真正要发的圈子上。 */
const crumbs = computed(() => {
  const trail: { label: string; to?: string }[] = [{ label: '首页', to: '/' }, { label: '圈子', to: '/sections' }]
  const current = sections.value.find((s) => s.id === section.value)
  const name = editedSectionName.value || current?.name || ''
  if (name) trail.push({ label: name, to: current ? `/section/${current.id}` : undefined })
  trail.push({ label: editId ? '改帖' : '发帖' })
  return trail
})

await load()

useHead({ title: (editId ? '改帖' : '起一帖') + ' · ViceTable' })
</script>
