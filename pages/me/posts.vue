<template>
  <MeSubpage
    title="我的帖子"
    lead="管理你发布过的主题，按审核状态筛选，也可以直接搜索标题和正文。"
    icon="edit"
    active="posts"
    :crumbs="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '我的帖子' }]"
    :stats="stats"
  >
    <template #actions>
      <NuxtLink class="mp-btn mp-btn--primary" to="/compose">
        <AppIcon name="plus" :size="16" />
        写新帖子
      </NuxtLink>
    </template>

    <section class="mp-panel mp-panel--flush">
      <div class="mp-toolbar mp-toolbar--split">
        <div class="mp-tabs" role="tablist" aria-label="帖子状态">
          <button
            v-for="t in tabs"
            :key="t.status"
            class="mp-tab"
            :class="{ 'is-active': status === t.status }"
            type="button"
            role="tab"
            :aria-selected="status === t.status"
            @click="status = t.status"
          >
            {{ t.label }}
          </button>
        </div>

        <div class="searchbox searchbox--compact mp-search" role="search">
          <AppIcon class="searchbox__icon" name="search" :size="16" />
          <input v-model="search" type="search" placeholder="搜索我的帖子" aria-label="搜索我的帖子" />
          <button v-if="search" class="searchbox__clear" type="button" aria-label="清空搜索" @click="search = ''">
            <AppIcon name="close" :size="13" />
          </button>
        </div>
      </div>

      <div class="mp-resultline">
        <span>{{ activeTabLabel }}</span>
        <span v-if="loaded">已载入 {{ items.length }} 篇</span>
        <span v-else>正在整理</span>
      </div>

      <MeSkeleton v-if="loading && !loaded" :rows="3" />

      <MeEmpty
        v-else-if="!items.length && note"
        icon="lock"
        title="帖子没有取回来"
        :lead="note"
      >
        <template #actions>
          <button class="mp-btn mp-btn--quiet" type="button" @click="reload">再试一次</button>
        </template>
      </MeEmpty>

      <MeEmpty
        v-else-if="loaded && !items.length"
        icon="edit"
        :title="search ? '没有搜到匹配的帖子' : `这个状态下还没有帖子`"
        :lead="search ? '换个关键词，或清空搜索看看全部帖子。' : '换个状态看看，或者写下第一篇。'"
      >
        <template #actions>
          <NuxtLink v-if="search" class="mp-btn mp-btn--quiet" to="/me/posts" @click="search = ''">清空搜索</NuxtLink>
          <NuxtLink v-else class="mp-btn mp-btn--primary" to="/compose">去发帖</NuxtLink>
        </template>
      </MeEmpty>

      <ul v-else class="mp-post-list">
        <li v-for="post in items" :key="post.id" class="mp-post-item">
          <PostCard :post="post" :names="postNames" origin="me-posts" />
          <div class="mp-post-item__foot">
            <span>帖子编号 #{{ post.id }}</span>
            <button class="mp-btn mp-btn--danger mp-btn--sm" type="button" :disabled="busyId === post.id" @click="remove(post)">
              <AppIcon name="trash" :size="14" />
              {{ busyId === post.id ? '删除中' : '删除' }}
            </button>
          </div>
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
        <span class="mp-aside-card__icon"><AppIcon name="message" :size="18" /></span>
        <h2>发帖小提示</h2>
        <p>标题写清楚主题，正文补充关键信息；带图的帖子更容易被看到。</p>
        <NuxtLink class="mp-textlink" to="/compose">去写一篇 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
    </template>
  </MeSubpage>
</template>

<script setup lang="ts">
definePageMeta({ middleware: 'auth' })

const { status, search, tabs, list, busyId, remove, note: actionNote } = useMyPosts()
const { items, loading, done, loaded, note, more, reload } = list
const { names: postNames, hydrate: hydratePostNames } = usePostMentionNames(() => items.value)

await list.reload()
await hydratePostNames()

const activeTabLabel = computed(() => tabs.find((tab) => tab.status === status.value)?.label || '我的帖子')
const stats = computed(() => [
  { label: '当前分类', value: activeTabLabel.value },
  { label: '已载入', value: items.value.length, unit: '篇' },
  { label: '搜索', value: search.value ? '已筛选' : '未筛选' },
])

useHead({ title: '我的帖子 · ViceTable' })
</script>
