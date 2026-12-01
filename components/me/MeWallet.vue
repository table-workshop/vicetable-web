<template>
  <section class="me-card me-wallet">
    <div class="me-wallet__scan" aria-hidden="true" />
    <header class="me-wallet__head">
      <span class="me-wallet__mark"><AppIcon name="wallet" :size="18" /></span>
      <div>
        <p class="me-kicker">WALLET / 资产</p>
        <h2 class="me-wallet__title">我的钱包</h2>
      </div>
      <span class="me-wallet__pulse" aria-hidden="true" />
    </header>

    <p class="me-wallet__num">
      {{ amount }}<span class="me-wallet__unit">{{ currency }}</span>
    </p>
    <p class="me-wallet__hint">{{ hint }}</p>

    <NuxtLink class="me-wallet__link" to="/me/wallet">
      查看收支明细<AppIcon name="chevron" :size="13" />
    </NuxtLink>
  </section>
</template>

<script setup lang="ts">
const props = defineProps<{ assets: number; currency: string; hint: string }>()

const amount = computed(() => new Intl.NumberFormat('zh-CN').format(props.assets))
</script>
