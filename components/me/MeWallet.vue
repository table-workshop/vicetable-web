<template>
  <section class="me-wallet">
    <div class="me-wallet__main">
      <p class="me-wallet__num">
        {{ amount }}<span class="me-wallet__unit">{{ currency }}</span>
      </p>
      <p class="me-wallet__hint">{{ hint }}</p>
    </div>
    <p class="me-wallet__soon">钱包 · 待开放</p>
  </section>
</template>

<script setup lang="ts">
/**
 * 对齐 App `pages/tabPage/user.vue:101-121` 的深色资产卡：
 * 左边 {assets}{currencyName} + 「邀请好友赚取更多{currencyName}」，右边「钱包」。
 * 钱包指向 assets 页（还没做），所以这里写着「待开放」而不是给死链。
 */
const props = defineProps<{ assets: number; currency: string; hint: string }>()

const amount = computed(() => new Intl.NumberFormat('zh-CN').format(Number(props.assets) || 0))
</script>
