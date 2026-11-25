<template>
  <section class="me-vip">
    <p class="me-vip__text">
      {{ isVip ? '已开通尊贵VIP' : '开通VIP享受十余项尊贵特权' }}
    </p>
    <p class="me-vip__mark" aria-hidden="true">VIP</p>
    <p v-if="isVip && until" class="me-vip__note">有效期到 {{ until }}</p>
  </section>
</template>

<script setup lang="ts">
/**
 * 对齐 App `pages/tabPage/user.vue:88-98` 的 .open-vip 条：
 * 已开通 → 已开通尊贵VIP；未开通 → 开通VIP享受十余项尊贵特权。
 * 开通入口在 buyvip 页（还没做），这里只陈述状态，不放死链；
 * 特权文案在 App 也只出现在 buyvip 页，故不搬到这里。
 */
defineProps<{ isVip: boolean; until: string }>()
</script>
