<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '我的收藏' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">我的收藏</h1>
      <NuxtLink class="mlist__act" to="/search" aria-label="搜索">搜索</NuxtLink>
    </header>

    <p v-if="!items.length && note" class="mlist__state">{{ note }}</p>
    <p v-else-if="loaded && !items.length" class="mlist__state">暂时没有数据</p>

    <ul v-if="items.length" class="mlist__rows">
      <li v-for="post in items" :key="post.id" class="mlist__row">
        <PostCard :post="post" :names="postNames" origin="me-marks" />
      </li>
    </ul>

    <button v-if="items.length && !done" class="mlist__more" type="button" :disabled="loading" @click="more">
      {{ loading ? '正在加载' : '加载更多' }}
    </button>
    <p v-if="items.length && note" class="mlist__note">{{ note }}</p>
  </main>
</template>

<script setup lang="ts">
/** 我的收藏。对齐 App `pages/user/usermark.vue`（只做帖子收藏）。 */
definePageMeta({ middleware: 'auth' })

const { list } = usePostMarks()
const { items, loading, done, loaded, note, more } = list
const { names: postNames, hydrate: hydratePostNames } = usePostMentionNames(() => items.value)

await list.reload()
await hydratePostNames()

useHead({ title: '我的收藏 · ViceTable' })
</script>