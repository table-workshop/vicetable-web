<template>
  <MeSubpage
    title="我的动态"
    lead="短动态、图片、视频和转发都收在这里，按审核状态查看和管理。"
    icon="grid"
    active="moments"
    :crumbs="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '我的动态' }]"
    :stats="stats"
  >
    <template #actions>
      <NuxtLink class="mp-btn mp-btn--primary" to="/space/compose">
        <AppIcon name="plus" :size="16" />
        发布动态
      </NuxtLink>
    </template>

    <section class="mp-panel mp-panel--flush">
      <div class="mp-toolbar">
        <div class="mp-tabs" role="tablist" aria-label="动态状态">
          <button
            v-for="t in tabs"
            :key="t.type"
            class="mp-tab"
            :class="{ 'is-active': type === t.type }"
            type="button"
            role="tab"
            :aria-selected="type === t.type"
            @click="type = t.type"
          >
            {{ t.label }}
          </button>
        </div>
      </div>

      <div class="mp-resultline">
        <span>{{ activeTabLabel }}</span>
        <span v-if="loaded">已载入 {{ items.length }} 条</span>
        <span v-else>正在整理</span>
      </div>

      <MeSkeleton v-if="loading && !loaded" :rows="3" />

      <MeEmpty
        v-else-if="!items.length && note"
        icon="lock"
        title="动态没有取回来"
        :lead="note"
      >
        <template #actions>
          <button class="mp-btn mp-btn--quiet" type="button" @click="reload">再试一次</button>
        </template>
      </MeEmpty>

      <MeEmpty
        v-else-if="loaded && !items.length"
        icon="grid"
        title="这里还没有动态"
        lead="换个状态看看，或者分享一条此刻的想法。"
      >
        <template #actions>
          <NuxtLink class="mp-btn mp-btn--primary" to="/space/compose">去发动态</NuxtLink>
        </template>
      </MeEmpty>

      <ul v-else class="mp-moment-list">
        <li v-for="space in items" :key="space.id" class="mp-moment-item">
          <MomentRow
            :item="space"
            :names="mentionNames"
            :busy="busyId === Number(space.id)"
            origin="me-moments"
            @remove="remove(space)"
          />
        </li>
      </ul>

      <div v-if="items.length && !done" class="mp-more-wrap">
        <button class="mp-more" type="button" :disabled="loading" @click="more">
          {{ loading ? '正在加载' : '加载更多' }}
        </button>
      </div>
      <p v-if="items.length && note" class="mp-note">{{ note }}</p>
    </section>

    <p v-if="actionNote" class="mp-note">{{ actionNote }}</p>

    <template #aside>
      <section class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="flame" :size="18" /></span>
        <h2>动态和帖子的区别</h2>
        <p>动态更轻，适合随手记录；帖子适合完整表达，并能进入圈子和榜单。</p>
        <NuxtLink class="mp-textlink" to="/compose">去写帖子 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
    </template>
  </MeSubpage>
</template>

<script setup lang="ts">
definePageMeta({ middleware: 'auth' })

const { type, tabs, list, busyId, remove, note: actionNote } = useMySpaces()
const { items, loading, done, loaded, note, more, reload } = list
const { names: mentionNames, hydrate: hydrateMentions } = useSpaceMentionNames(() => items.value)

await list.reload()
await hydrateMentions()

const activeTabLabel = computed(() => tabs.find((tab) => tab.type === type.value)?.label || '我的动态')
const stats = computed(() => [
  { label: '当前分类', value: activeTabLabel.value },
  { label: '已载入', value: items.value.length, unit: '条' },
  { label: '列表状态', value: done.value ? '已到底' : '可继续加载' },
])

useHead({ title: '我的动态 · ViceTable' })
</script>
