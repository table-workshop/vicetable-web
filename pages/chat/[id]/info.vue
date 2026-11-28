<template>
  <main class="mlist">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" :to="`/chat/${chatid}${backQuery}`">← 返回</NuxtLink>
      <h1 class="mlist__title">聊天信息</h1>
    </header>

    <section class="mlist__user">
      <img v-if="avatar" class="mlist__avatar" :src="avatar" :alt="name" />
      <span v-else class="mlist__avatar mlist__avatar--text">{{ initial }}</span>
      <div class="mlist__body">
        <p class="mlist__name">{{ name }}</p>
        <p class="mlist__intro">{{ type === 1 ? '群聊' : isSelf ? '这是你自己' : '私聊' }}</p>
      </div>
    </section>

    <p v-if="note" class="mlist__note">{{ note }}</p>

    <section class="mlist__rows">
      <div v-if="type === 0 && peerUid" class="mlist__row">
        <NuxtLink class="mlist__actbtn" :to="`/user/${peerUid}`">查看主页</NuxtLink>
        <button class="mlist__actbtn" type="button" :disabled="busy" @click="toggleBan">
          {{ banned ? '解除屏蔽' : '屏蔽对方' }}
        </button>
        <NuxtLink class="mlist__actbtn" :to="`/report?from=/chat/${chatid}`">举报用户</NuxtLink>
      </div>

      <div v-else-if="type === 1" class="mlist__row">
        <NuxtLink v-if="creatorUid" class="mlist__actbtn" :to="`/user/${creatorUid}`">
          创建人{{ creatorName ? ' · ' + creatorName : '' }}
        </NuxtLink>
        <button v-if="isAdmin" class="mlist__actbtn" type="button" :disabled="busy" @click="toggleBan">
          {{ banned ? '解除禁言' : '全体禁言' }}
        </button>
        <NuxtLink class="mlist__actbtn" :to="`/report?from=/chat/${chatid}`">举报群聊</NuxtLink>
        <button v-if="isCreator" class="mlist__actbtn" type="button" :disabled="busy" @click="removeChat">
          删除群聊
        </button>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
/**
 * 聊天信息。对齐 App `pages/chat/info.vue`：
 * 私聊 = 查看主页 / 屏蔽或解除 / 举报用户；群聊 = 创建人 / 全体禁言(管理员) / 举报 / 删除群聊(群主)。
 * 取数走 `SProChat/groupInfo{id}`（私聊群聊同一条接口，type 区分）。
 */
import type { StarUser } from '~/types/starpro'
import { userDisplayName } from '~/utils/mention'
import { firstGlyph } from '~/utils/text'

definePageMeta({ middleware: 'auth', key: route => route.path })

const route = useRoute()
const chatid = Number(route.params.id)
if (!Number.isFinite(chatid) || chatid <= 0) {
  throw createError({ statusCode: 404, statusMessage: '这个会话不存在' })
}
const auth = useAuth()
const bff = useBff()
const feedback = useFeedback()

interface ChatInfo {
  id?: number
  type?: number
  ban?: number
  name?: string
  pic?: string
  uid?: number
  userJson?: StarUser
}

const { data, refresh } = await useAsyncData(`chat-info-${chatid}`, async () => {
  // groupInfo 只认群聊（私聊 id 会回「群聊不存在」）；私聊从会话列表里取同一行的 ban/对端 uid。
  const res = await bff.get<{ code?: number; msg?: string; data?: ChatInfo }>('/SProChat/groupInfo', { id: chatid })
  if (Number(res?.code) === 1 && res?.data) return res.data
  const rooms = await bff.get<{ code?: number; data?: ChatInfo[] }>('/SProChat/myChat', {
    limit: 30,
    page: 1,
    order: 'lastTime'
  })
  return (rooms?.data || []).find((row) => Number(row.id) === chatid) ?? null
})

if (!data.value) throw createError({ statusCode: 404, statusMessage: '这个会话不存在' })

const type = computed(() => Number(data.value?.type || 0))
/** myChat 行里的 `uid` 是「我自己」，私聊对端在 userJson.uid（同 MessageRow / MessageChat 口径） */
const peerUid = computed(() => Number(data.value?.userJson?.uid || 0))
/** groupInfo 行的 `uid` 是群主（App `pages/chat/info.vue`: groupUser = data.uid）；创建人只对群聊有意义 */
const creatorUid = computed(() => (type.value === 1 ? Number(data.value?.uid || 0) : 0))
const isSelf = computed(() => peerUid.value === Number(auth.user?.uid || 0))
const isCreator = computed(() => creatorUid.value > 0 && creatorUid.value === Number(auth.user?.uid || 0))
const isAdmin = computed(() => {
  const group = String(auth.user?.groupKey || '')
  return type.value === 1 && (group === 'administrator' || group === 'editor')
})
const banned = computed(() => Number(data.value?.ban || 0) > 0)

const { data: peer } = await useAsyncData(`chat-info-peer-${chatid}`, async () => {
  if (type.value !== 0 || !peerUid.value) return null
  const res = await bff.get<{ code?: number; data?: StarUser }>('/SProUsers/userInfo', { key: peerUid.value })
  return Number(res?.code) === 1 ? (res?.data ?? null) : null
})

const { data: creator } = await useAsyncData(`chat-info-creator-${chatid}`, async () => {
  if (!creatorUid.value) return null
  const res = await bff.get<{ code?: number; data?: StarUser }>('/SProUsers/userInfo', { key: creatorUid.value })
  return Number(res?.code) === 1 ? (res?.data ?? null) : null
})
const creatorName = computed(() => userDisplayName(creator.value))

const name = computed(() => {
  if (type.value === 1) return String(data.value?.name || '群聊')
  return String(peer.value?.screenName || peer.value?.name || '对方')
})
const avatar = computed(() =>
  type.value === 1 ? String(data.value?.pic || '') : String(peer.value?.avatar || '')
)
const initial = computed(() => firstGlyph(name.value))
const backQuery = computed(() =>
  type.value === 0 && peerUid.value ? `?uid=${peerUid.value}&name=${encodeURIComponent(name.value)}` : ''
)

const busy = ref(false)

async function toggleBan() {
  const tip = type.value === 1
    ? banned.value ? '确定要解除全体禁言吗？' : '确定要全体禁言吗？'
    : banned.value ? '确定要解除屏蔽吗？' : '确定要屏蔽对方吗？'
  if (!import.meta.client || !window.confirm(tip)) return
  if (busy.value) return
  busy.value = true
  try {
    const res = await bff.get<{ code?: number; msg?: string }>('/SProChat/banChat', {
      id: chatid,
      type: banned.value ? 0 : 1
    })
    if (Number(res?.code) === 1) {
      feedback.note.value = res?.msg || '操作成功'
      await refresh()
    } else {
      feedback.note.value = res?.msg || '操作没成功'
    }
  } finally {
    busy.value = false
  }
}

async function removeChat() {
  if (!import.meta.client || !window.confirm('确定要删除该聊天室吗')) return
  if (busy.value) return
  busy.value = true
  try {
    const res = await bff.get<{ code?: number; msg?: string }>('/SProChat/deleteChat', { chatid })
    if (Number(res?.code) === 1) {
      await navigateTo('/messages/groups')
      return
    }
    feedback.note.value = res?.msg || '删除没成功'
  } finally {
    busy.value = false
  }
}

const note = feedback.note
useHead({ title: '聊天信息 · ViceTable' })
</script>