<template>
  <NuxtLink class="me-vip" to="/me/buyvip">
    <p class="me-vip__text">
      {{ isVip ? '已开通尊贵VIP' : '开通VIP享受十余项尊贵特权' }}
    </p>
    <span class="me-vip__assets">
      <img class="me-vip__crown" src="/app/badges/vip01.png" alt="" aria-hidden="true">
      <img class="me-vip__tag" src="/app/badges/vip03.png" alt="V会员">
    </span>
  </NuxtLink>
</template>

<script setup lang="ts">
/**
 * 对齐 App `pages/tabPage/user.vue:88-98` 的 .open-vip 条：
 * 已开通 → 已开通尊贵VIP；未开通 → 开通VIP享受十余项尊贵特权。
 * 两种状态在 App 里都跳 `/pages/user/buyvip`，网页端对应 `/me/buyvip`。
 */
defineProps<{ isVip: boolean }>()
</script>
