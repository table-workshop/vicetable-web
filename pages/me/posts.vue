<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '我的帖子' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">我的帖子</h1>
    </header>

    <nav class="mlist__tabs" aria-label="帖子状态">
      <button
        v-for="t in tabs"
        :key="t.status"
        class="mlist__tab"
        :class="{ 'is-active': status === t.status }"
        type="button"
        @click="status = t.status"
      >
        {{ t.label }}
      </button>
    </nav>

    <div class="searchbox searchbox--compact mlist__search" role="search">
      <AppIcon class="searchbox__icon" name="search" :size="16" />
      <input v-model="search" type="search" placeholder="输入搜索关键字" aria-label="搜索我的帖子" />
      <button v-if="search" class="searchbox__clear" type="button" aria-label="清空搜索" @click="search = ''">
        <AppIcon name="close" :size="13" />
      </button>
    </div>

    <p v-if="loading && !loaded" class="mlist__state">正在取…</p>
    <p v-else-if="!items.length && note" class="mlist__state">{{ note }}</p>
    <p v-else-if="loaded && !items.length" class="mlist__state">暂时没有数据</p>

    <ul v-if="items.length" class="mlist__rows">
      <li v-for="post in items" :key="post.id" class="mlist__row">
        <PostCard :post="post" :names="postNames" origin="me-posts" />
        <div class="mlist__acts">
          <button class="pill pill--quiet" type="button" :disabled="busyId === post.id" @click="remove(post)">
            {{ busyId === post.id ? '删除中' : '删除' }}
          </button>
        </div>
      </li>
    </ul>

    <button v-if="items.length && !done" class="mlist__more" type="button" :disabled="loading" @click="more">
      {{ loading ? '正在加载' : '加载更多' }}
    </button>
    <p v-if="items.length && note" class="mlist__note">{{ note }}</p>
    <p v-if="actionNote" class="mlist__note">{{ actionNote }}</p>
  </main>
</template>

<script setup lang="ts">
/**
 * 我的帖子。只做编排：取数/删除在 `useMyPosts`，分页在 `usePagedList`。
 * 对齐 App `pages/forum/myPost.vue`（三个状态页签 + 搜索 + 删除）。
 */
definePageMeta({ middleware: 'auth' })

const { status, search, tabs, list, busyId, remove, note: actionNote } = useMyPosts()
const { items, loading, done, loaded, note, more } = list
const { names: postNames, hydrate: hydratePostNames } = usePostMentionNames(() => items.value)

await list.reload()
await hydratePostNames()

useHead({ title: '我的帖子 · ViceTable' })
</script>