<template>
  <!-- 整页可见性（App info.vue:171-205）：只有圈子 slug 是 vip / lv4 才会锁 -->
  <PostRichBody v-if="gate === 'none'" class="pd__body" :html="html" />
  <div v-else-if="gate === 'login'" class="pd-lock">
    <p class="pd-lock__text">该内容需要登录后查看。</p>
    <p class="pd-lock__act">
      <NuxtLink class="pill pill--fill" to="/login">立即登录</NuxtLink>
    </p>
  </div>
  <div v-else-if="gate === 'vip'" class="pd-lock">
    <p class="pd-lock__text">该帖子仅 VIP 才能查看。</p>
    <p class="pd-lock__act">
      <NuxtLink class="pill pill--fill" to="/me/buyvip">立即开通</NuxtLink>
    </p>
  </div>
  <div v-else class="pd-lock">
    <p class="pd-lock__text">该帖子需达到 4 级才能查看。</p>
    <p class="pd-lock__act">
      <NuxtLink class="pill pill--fill" to="/me/task">做任务升级</NuxtLink>
    </p>
  </div>
</template>

<script setup lang="ts">
import type { PageGate } from '~/utils/postView'

defineProps<{ gate: PageGate; html: string }>()
</script>