<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '消息', to: '/messages/inbox' }, { label: '会话', to: `/chat/${chatid}${backQuery}` }, { label: '聊天信息' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">聊天信息</h1>
    </header>

    <section class="mlist__user">
      <span class="mlist__facewrap">
        <img v-if="avatar" class="mlist__avatar" :src="avatar" :alt="name" />
        <span v-else class="mlist__avatar mlist__avatar--text">{{ initial }}</span>
        <span
          v-if="showUserOnline() && type === 0"
          class="mlist__dot"
          :class="{ 'is-online': peerOnline }"
          aria-hidden="true"
        />
      </span>
      <div class="mlist__body">
        <p class="mlist__name">{{ name }}</p>
        <p class="mlist__intro">{{ type === 1 ? '群聊' : isSelf ? '这是你自己' : '私聊' }}</p>
      </div>
    </section>

    <p v-if="note" class="mlist__note">{{ note }}</p>

    <section class="mlist__rows">
      <div v-if="type === 0" class="mlist__row">
        <NuxtLink v-if="peerUid" class="mlist__actbtn" :to="`/user/${peerUid}?from=chat`">查看主页</NuxtLink>
        <NuxtLink class="mlist__actbtn" :to="`/chat/${chatid}/history`">聊天记录</NuxtLink>
        <button v-if="canBlock" class="mlist__actbtn" type="button" :disabled="busy" @click="setBan(1)">
          屏蔽对方
        </button>
        <button v-else-if="blocked" class="mlist__actbtn" type="button" :disabled="busy" @click="setBan(0)">
          解除屏蔽
        </button>
        <NuxtLink class="mlist__actbtn" :to="`/report?from=/chat/${chatid}`">举报用户</NuxtLink>
      </div>

      <div v-else-if="isAdmin" class="mlist__row">
        <NuxtLink class="mlist__actbtn" :to="`/chat/${chatid}/edit`">修改群资料</NuxtLink>
        <button class="mlist__actbtn" type="button" :disabled="busy" @click="setBan(muted ? 0 : 1)">
          {{ muted ? '解除禁言' : '全体禁言' }}
        </button>
        <NuxtLink class="mlist__actbtn" :to="`/report?from=/chat/${chatid}`">举报群聊</NuxtLink>
        <button v-if="isCreator" class="mlist__actbtn" type="button" :disabled="busy" @click="removeChat">
          删除群聊
        </button>
      </div>

      <div v-else class="mlist__row">
        <NuxtLink v-if="creatorUid" class="mlist__actbtn" :to="`/user/${creatorUid}?from=chat`">
          创建人{{ creatorName ? ' · ' + creatorName : '' }}
        </NuxtLink>
        <NuxtLink class="mlist__actbtn" :to="`/report?from=/chat/${chatid}`">举报群聊</NuxtLink>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
/**
 * 聊天信息。对齐 App `pages/chat/info.vue` 的分组：
 * 私聊 = 查看主页 / 聊天记录 / 屏蔽或解除 / 举报用户；
 * 群管理员 = 修改群资料 / 全体禁言或解除 / 举报群聊 / 删除群聊（仅群主）；
 * 群成员 = 创建人 / 举报群聊。
 * 头像右上角的状态点只在私聊且 `showUserOnline()` 开着时出现（同 App）。
 */
import type { StarUser } from '~/types/starpro'
import { showUserOnline } from '~/utils/appSwitch'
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

const { data, refresh } = await useChatRoom(chatid)

if (!data.value) throw createError({ statusCode: 404, statusMessage: '这个会话不存在' })

const type = computed(() => Number(data.value?.type || 0))
/** myChat 行里的 `uid` 是「我自己」，私聊对端在 userJson.uid（同 MessageRow / MessageChat 口径） */
const peerUid = computed(() => Number(data.value?.userJson?.uid || 0))
/** groupInfo 行的 `uid` 是群主（App `pages/chat/info.vue`: groupUser = data.uid） */
const creatorUid = computed(() => (type.value === 1 ? Number(data.value?.uid || 0) : 0))
const isSelf = computed(() => peerUid.value === Number(auth.user?.uid || 0))
const isCreator = computed(() => creatorUid.value > 0 && creatorUid.value === Number(auth.user?.uid || 0))
const isAdmin = computed(() => {
  const group = String(auth.user?.groupKey || '')
  return type.value === 1 && (group === 'administrator' || group === 'editor')
})
const banState = computed(() => Number(data.value?.ban || 0))
/** 私聊 ban 记的是「谁屏蔽了谁」：0=没屏蔽，我自己 uid=我屏蔽了对方，其它值=对方屏蔽我 */
const blocked = computed(() => banState.value > 0 && banState.value === Number(auth.user?.uid || 0))
const canBlock = computed(() => type.value === 0 && banState.value === 0)
const muted = computed(() => type.value === 1 && banState.value !== 0)

const { data: peer } = await useAsyncData(`chat-info-peer-${chatid}`, async () => {
  if (type.value !== 0 || !peerUid.value) return null
  const res = await bff.get<{ code?: number; data?: StarUser }>('/SProUsers/userInfo', { key: peerUid.value })
  return Number(res?.code) === 1 ? (res?.data ?? null) : null
})
const peerOnline = computed(() => Number(peer.value?.isOnline || 0) === 1)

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

async function setBan(next: 0 | 1) {
  const tip = type.value === 1
    ? next === 0 ? '确定要解除全体禁言吗？' : '确定要全体禁言吗？'
    : next === 0 ? '确定要解除屏蔽吗？' : '确定要屏蔽对方吗？'
  if (!import.meta.client || !window.confirm(tip)) return
  if (busy.value) return
  busy.value = true
  try {
    const res = await bff.get<{ code?: number; msg?: string }>('/SProChat/banChat', {
      id: chatid,
      type: next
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