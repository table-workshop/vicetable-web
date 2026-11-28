<template>
  <main class="mlist">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" to="/">←</NuxtLink>
      <h1 class="mlist__title">群聊助手</h1>
    </header>

    <p class="mlist__state">所有群聊都收集在这里，点进去直接说话。</p>

    <label class="mlist__search">
      <input v-model="keyword"  type="search" placeholder="搜索群聊名称" />
    </label>

    <p v-if="loading && !loaded" class="mlist__state">正在取群聊…</p>
    <p v-else-if="note" class="mlist__note">{{ note }}</p>
    <p v-else-if="loaded && !shown.length" class="mlist__state">
      {{ keyword ? '没有匹配的群聊。' : '还没有可加入的群聊。' }}
    </p>

    <ul v-else class="mlist__rows">
      <li v-for="row in shown" :key="row.id">
        <NuxtLink class="mlist__user" :to="{ path: `/chat/${row.id}`, query: { name: row.name || '群聊' } }">
          <img v-if="row.avatar" class="mlist__avatar" :src="row.avatar" alt="" />
          <span v-else class="mlist__avatar mlist__avatar--text">{{ (Array.from(row.name || '群')[0] || '群') }}</span>
          <div class="mlist__body">
            <p class="mlist__name">{{ row.name || '群聊' }}</p>
            <p class="mlist__intro">{{ previewOf(row) }}</p>
          </div>
          <span v-if="row.unread" class="mlist__badge">{{ row.unread > 99 ? '99+' : row.unread }}</span>
        </NuxtLink>
      </li>
    </ul>

    <button
      v-if="shown.length && !done"
      class="mlist__more"
      type="button"
      :disabled="loading"
      @click="more"
    >
      加载更多
    </button>
  </main>
</template>

<script setup lang="ts">
import { useGroupChats, type GroupChat } from '~/composables/useGroupChats'

definePageMeta({ middleware: 'auth' })

const { list } = useGroupChats()
const { items, loading, loaded, done, note, more } = list

const keyword = ref('')
const shown = computed(() => {
  const q = keyword.value.trim()
  if (!q) return items.value
  return items.value.filter((row) => String(row.name || '').includes(q))
})

await list.reload()
useHead({ title: '群聊助手 · ViceTable' })

/** App `pages/inbox/group.vue` 的预览：文本 / [图片] / [语音] / 系统提示 */
function previewOf(row: GroupChat) {
  const last = row.lastMsg
  if (!last) return '还没有消息'
  const type = Number(last.type || 0)
  if (type === 0) return String(last.text || '').slice(0, 40)
  if (type === 1) return '[图片]'
  if (type === 2) return '[语音]'
  if (type === 4) return String(last.text || '[系统提示]')
  return '[消息]'
}
</script>