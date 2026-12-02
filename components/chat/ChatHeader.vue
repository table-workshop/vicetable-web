<script setup lang="ts">
/**
 * 会话详情页头：返回 + 对方头像/名字/在线状态 + 「聊天信息」。
 * 「聊天信息」对应 App `pages/chat/info.vue`（查看主页 / 屏蔽 / 举报 / 群管理）。
 * 群聊没有「在线」这一说：只在全体禁言时给一行状态，名字点进去就是群资料。
 * 返回同 App 的 navigateBack：有上一页就回上一页（帖子/用户页发起的私信），直接打开则回会话列表。
 */
import { showUserOnline } from '~/utils/appSwitch'

const props = defineProps<{
  chatid: number
  peerUid: number
  name: string
  avatar: string
  initial: string
  online: boolean
  /** 拉黑/被拉黑都会让服务端 ban 生效，网页端只读展示 */
  banned: boolean
  group?: boolean
  /** 群聊全体禁言（TypechoChat.ban） */
  muted?: boolean
}>()

const status = computed(() => {
  if (props.group) return props.muted ? '全体禁言中' : ''
  if (props.banned) return '暂时无法发送消息'
  // App `pages/chat/chat.vue:27-28`：在线/离线只在 showUserOnlineStatus() 开着时出现
  if (!showUserOnline()) return ''
  return props.online ? '在线' : '离线'
})

const router = useRouter()

function onBack(e: MouseEvent) {
  if (import.meta.client && window.history.state?.back) {
    e.preventDefault()
    router.back()
  }
}
</script>

<template>
  <section class="ct-head">
    <NuxtLink class="ct-back" to="/messages/inbox" aria-label="返回会话列表" @click="onBack"><AppIcon name="back" :size="15" /></NuxtLink>
    <NuxtLink v-if="peerUid && !group" class="ct-who" :to="`/user/${peerUid}?from=chat`">
      <ChatFace :avatar="avatar" :initial="initial" :name="name" />
      <span class="ct-who__text">
        <span class="ct-who__name">{{ name }}</span>
        <span v-if="status" class="ct-who__status">{{ status }}</span>
      </span>
    </NuxtLink>
    <NuxtLink v-else-if="group" class="ct-who" :to="`/chat/${chatid}/info`">
      <ChatFace :avatar="avatar" :initial="initial" :name="name" />
      <span class="ct-who__text">
        <span class="ct-who__name">{{ name }}</span>
        <span v-if="status" class="ct-who__status">{{ status }}</span>
      </span>
    </NuxtLink>
    <span v-else class="ct-who__name">{{ name }}</span>
    <NuxtLink class="pill pill--quiet ct-acts nowrap" :to="`/chat/${chatid}/info`">聊天信息</NuxtLink>
  </section>
</template>