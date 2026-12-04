<template>
  <NuxtLink class="mc-vip" to="/me/buyvip">
    <span class="mc-vip__crown"><img src="/app/badges/vip01.png" alt="" aria-hidden="true"></span>
    <span class="mc-vip__copy">
      <small class="mc-vip__eyebrow">MEMBERSHIP</small>
      <strong class="mc-vip__title">{{ isVip ? 'VIP 会员生效中' : '解锁 VIP 会员' }}</strong>
      <span class="mc-vip__hint">{{ isVip ? '查看你的专属身份与全部权益' : '专属身份、徽章与十余项社区特权' }}</span>
    </span>
    <img class="mc-vip__tag" src="/app/badges/vip03.png" alt="V会员">
    <span class="mc-vip__go" aria-hidden="true"><AppIcon name="chevron" :size="14" /></span>
  </NuxtLink>
</template>

<script setup lang="ts">
defineProps<{ isVip: boolean }>()
</script>
