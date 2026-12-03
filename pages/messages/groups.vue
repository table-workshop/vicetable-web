<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '消息', to: '/messages/inbox' }, { label: '群聊助手' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">群聊助手</h1>
    </header>

    <p class="mlist__state">所有群聊都收集在这里，点进去直接说话。</p>

    <div class="searchbox searchbox--compact mlist__search" role="search">
      <AppIcon class="searchbox__icon" name="search" :size="16" />
      <input v-model="keyword" type="search" placeholder="搜索群聊名称" aria-label="搜索群聊名称" />
      <button v-if="keyword" class="searchbox__clear" type="button" aria-label="清空搜索" @click="keyword = ''">
        <AppIcon name="close" :size="13" />
      </button>
    </div>

    <p v-if="loading && !loaded" class="mlist__state">正在取群聊…</p>
    <p v-else-if="note" class="mlist__note">{{ note }}</p>
    <p v-else-if="loaded && !shown.length" class="mlist__state">
      {{ keyword ? '没有匹配的群聊。' : '还没有可加入的群聊。' }}
    </p>

    <ul v-else class="mlist__rows">
      <li v-for="row in shown" :key="row.id">
        <NuxtLink class="mlist__user" :to="{ path: `/chat/${row.id}`, query: { name: row.name || '群聊' } }">
          <img v-if="avatarOf(row)" class="mlist__avatar" :src="avatarOf(row)" alt="" />
          <span v-else class="mlist__avatar mlist__avatar--text">{{ firstGlyph(row.name, '群') }}</span>
          <div class="mlist__body">
            <p class="mlist__name">{{ row.name || '群聊' }}</p>
            <p class="mlist__intro">{{ previewOf(row) }}</p>
          </div>
          <span v-if="badgeOf(row)" class="mlist__badge">{{ badgeOf(row) > 99 ? '99+' : badgeOf(row) }}</span>
          <span v-if="row.lastTime" class="mlist__time num">{{ msgStamp(row.lastTime) }}</span>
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
import { chatPreview, msgStamp } from '~/utils/chatMsg'
import { firstGlyph } from '~/utils/text'

definePageMeta({ middleware: 'auth' })

const auth = useAuth()
const { list } = useGroupChats()
const { items, loading, loaded, done, note, more } = list
const myUid = computed(() => Number(auth.user?.uid || 0))

const keyword = ref('')
const shown = computed(() => {
  const q = keyword.value.trim()
  if (!q) return items.value
  return items.value.filter((row) => String(row.name || '').includes(q))
})

await list.reload()
useHead({ title: '群聊助手 · ViceTable' })

/** 群聊走 `pic`，混在列表里的私聊行走对方头像（App `inbox/group.vue` 的 `item.type==1` 分支） */
function avatarOf(row: GroupChat): string {
  return Number(row.type) === 1 ? String(row.pic || '') : String(row.userJson?.avatar || row.pic || '')
}

/**
 * 角标对齐 App：最后一条是我发的、或 `isNew==0`（已看过）都不显示；其余显示服务端 `unRead`。
 * 服务端这个列表有缓存，角标只作提示，真正的已读回写仍在会话页。
 */
function badgeOf(row: GroupChat): number {
  const n = Number(row.unRead || 0)
  if (n <= 0) return 0
  if (Number(row.lastMsg?.uid || 0) === myUid.value) return 0
  if (Number(row.isNew) === 0) return 0
  return n
}

/** 预览统一走 `chatPreview`，群聊多一个「发送者:」前缀（App `inbox/group.vue`） */
function previewOf(row: GroupChat) {
  return chatPreview(row, { group: true, myUid: Number(auth.user?.uid || 0), senderName: String(row.name || '群聊') })
}
</script>