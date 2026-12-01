<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '帖子草稿箱' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">帖子草稿箱</h1>
      <NuxtLink class="mlist__act" to="/me/posts">我的帖子</NuxtLink>
    </header>

    <p v-if="loading && !loaded" class="mlist__state">正在取草稿…</p>
    <p v-else-if="!items.length && note" class="mlist__state">{{ note }}</p>
    <p v-else-if="loaded && !items.length" class="mlist__state">还没有草稿</p>

    <ul v-if="items.length" class="mlist__rows">
      <li v-for="post in items" :key="post.id" class="mlist__row df">
        <div class="df__main">
          <p class="df__title">{{ post.title || '未命名草稿' }}</p>
          <p v-if="excerptOf(post)" class="df__text">{{ excerptOf(post) }}</p>
          <p class="df__meta">{{ stampDate(post.created) }}</p>
        </div>
        <div class="mlist__acts">
          <NuxtLink class="pill pill--quiet" :to="`/compose?id=${post.id}`">编辑</NuxtLink>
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
  </main>
</template>

<script setup lang="ts">
/**
 * 帖子草稿箱。对齐 App `pages/forum/draftList.vue`：列表 + 编辑 + 删除。
 * 取数/删除在 `useDrafts`，分页在 `usePagedList`；页面只负责摆版面。
 */
import type { StarPost } from '~/types/starpro'
import { richToText } from '~/utils/richText'
import { clipText } from '~/utils/text'
import { stampDate } from '~/utils/formatApp'

definePageMeta({ middleware: 'auth' })

const { list, busyId, remove, note } = useDrafts()
const { items, loading, done, loaded, more } = list

function excerptOf(post: StarPost): string {
  return clipText(richToText(post.text || ''), 120)
}

await list.reload()

useHead({ title: '帖子草稿箱 · ViceTable' })
</script>