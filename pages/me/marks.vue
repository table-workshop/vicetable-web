<template>
  <main class="mlist">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" to="/me">← 我的</NuxtLink>
      <h1 class="mlist__title">我的收藏</h1>
    </header>

    <p v-if="loading && !loaded" class="mlist__state">正在取…</p>
    <p v-else-if="!items.length && note" class="mlist__state">{{ note }}</p>
    <p v-else-if="loaded && !items.length" class="mlist__state">还没有收藏的帖子。</p>

    <ul v-if="items.length" class="mlist__rows">
      <li v-for="post in items" :key="post.id" class="mlist__row">
        <PostCard :post="post" />
        <div class="mlist__acts">
          <NuxtLink class="pill pill--quiet" :to="`/post/${post.id}`">查看</NuxtLink>
        </div>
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

await list.reload()

useHead({ title: '我的收藏 · ViceTable' })
</script>