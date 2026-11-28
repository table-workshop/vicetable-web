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
          <span v-else class="mlist__avatar mlist__avatar--text">{{ firstGlyph(row.name, '群') }}</span>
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
import { chatPreview } from '~/utils/chatMsg'
import { firstGlyph } from '~/utils/text'

definePageMeta({ middleware: 'auth' })

const auth = useAuth()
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

/** 预览统一走 `chatPreview`，群聊多一个「发送者:」前缀（App `inbox/group.vue`） */
function previewOf(row: GroupChat) {
  return chatPreview(row, { group: true, myUid: Number(auth.user?.uid || 0), senderName: String(row.name || '群聊') })
}
</script>