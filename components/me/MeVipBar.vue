<template>
  <NuxtLink class="me-card me-vip" to="/me/buyvip">
    <span class="me-vip__crown"><img src="/app/badges/vip01.png" alt="" aria-hidden="true"></span>
    <span class="me-vip__copy">
      <span class="me-kicker">MEMBERSHIP</span>
      <strong class="me-vip__title">{{ isVip ? 'VIP 会员已激活' : '开通 VIP 会员' }}</strong>
      <span class="me-vip__hint">{{ isVip ? '尊享社区全部会员权益' : '解锁专属身份与全部特权' }}</span>
    </span>
    <img class="me-vip__tag" src="/app/badges/vip03.png" alt="V会员">
    <AppIcon class="me-vip__arrow" name="chevron" :size="14" />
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
