<template>
  <main class="mlist">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" to="/"><AppIcon name="back" :size="15" /> 首页</NuxtLink>
      <h1 class="mlist__title">关注动态</h1>
      <NuxtLink class="mlist__act" to="/sections">找圈子</NuxtLink>
    </header>

    <p v-if="loading && !loaded" class="mlist__state">正在取…</p>
    <p v-else-if="!items.length && note" class="mlist__state">{{ note }}</p>
    <p v-else-if="loaded && !items.length" class="mlist__state">暂时没有数据</p>

    <ul v-if="items.length" class="mlist__rows">
      <li v-for="post in items" :key="post.id" class="mlist__row">
        <PostCard :post="post" :names="postNames" />
      </li>
    </ul>

    <button v-if="items.length && !done" class="mlist__more nowrap" type="button" :disabled="loading" @click="more">
      {{ loading ? '正在加载' : '加载更多' }}
    </button>
    <p v-if="items.length && note" class="mlist__note">{{ note }}</p>
  </main>
</template>

<script setup lang="ts">
/**
 * 关注动态。对齐 App `pages/forum/followPost.vue`：当前账号关注的人按发布时间倒序。
 * 取数在 `useFollowFeed`，分页在 `usePagedList`，这里只排版。
 */
definePageMeta({ middleware: 'auth' })

const { items, loading, done, loaded, note, more, reload } = useFollowFeed()
const { names: postNames, hydrate: hydratePostNames } = usePostMentionNames(() => items.value)

await reload()
await hydratePostNames()

useHead({ title: '关注动态 · ViceTable' })
</script>