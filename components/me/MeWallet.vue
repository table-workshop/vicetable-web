<template>
  <section class="me-wallet">
    <div class="me-wallet__main">
      <p class="me-wallet__num">
        {{ amount }}<span class="me-wallet__unit">{{ currency }}</span>
      </p>
      <p class="me-wallet__hint">{{ hint }}</p>
    </div>
    <NuxtLink class="me-wallet__link" to="/me/wallet"><AppIcon name="wallet" :size="15" />钱包</NuxtLink>
  </section>
</template>

<script setup lang="ts">
/**
 * 对齐 App `pages/tabPage/user.vue:101-121` 的深色资产卡：
 * 左边 {assets}{currencyName} + 「邀请好友赚取更多{currencyName}」，右边「钱包」。
 * 钱包进 `/me/wallet`（收支明细，取 `pay/payLogList`）。
 */
const props = defineProps<{ assets: number; currency: string; hint: string }>()

const amount = computed(() => new Intl.NumberFormat('zh-CN').format(props.assets))
</script>
