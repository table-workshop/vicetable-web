<script setup lang="ts">
/**
 * 会话详情页头：返回 + 对方头像/名字/在线状态 + 「对方主页」。
 * App 顶栏右侧「更多」是 `pages/chat/info.vue`（查看主页/聊天记录/拉黑/举报），那一页还没做，
 * 网页端只把其中「查看主页」直接提到顶栏，其余动作在页尾标待开放。
 */
const props = defineProps<{
  peerUid: number
  name: string
  avatar: string
  initial: string
  online: boolean
  /** 拉黑/被拉黑都会让服务端 ban 生效，网页端只读展示 */
  banned: boolean
}>()

const broken = ref(false)
const face = computed(() => (broken.value ? '' : props.avatar))
const status = computed(() => (props.banned ? '暂时无法发送消息' : props.online ? '在线' : '离线'))
</script>

<template>
  <section class="ct-head">
    <NuxtLink class="ct-back" to="/" aria-label="回到首页">←</NuxtLink>
    <NuxtLink v-if="peerUid" class="ct-who" :to="'/user/' + peerUid">
      <span class="ct-face">
        <img v-if="face" :src="face" :alt="name" width="48" height="48" fetchpriority="high" @error="broken = true" />
        <span v-else class="ct-face__initial">{{ initial }}</span>
      </span>
      <span class="ct-who__text">
        <span class="ct-who__name">{{ name }}</span>
        <span class="ct-who__status">{{ status }}</span>
      </span>
    </NuxtLink>
    <span v-else class="ct-who__name">{{ name }}</span>
    <NuxtLink v-if="peerUid" class="pill pill--quiet ct-acts nowrap" :to="'/user/' + peerUid">对方主页</NuxtLink>
  </section>
</template>
