<template>
  <section class="mc-wallet">
    <div class="mc-wallet__rings" aria-hidden="true" />
    <header class="mc-wallet__head">
      <span class="mc-wallet__mark"><AppIcon name="wallet" :size="18" /></span>
      <div>
        <p class="mc-wallet__eyebrow">AVAILABLE BALANCE</p>
        <h2 class="mc-wallet__title">我的钱包</h2>
      </div>
      <span class="mc-wallet__live" aria-hidden="true" />
    </header>

    <p class="mc-wallet__num">
      {{ amount }}<span class="mc-wallet__unit">{{ currency }}</span>
    </p>
    <p class="mc-wallet__hint">{{ hint }}</p>

    <div class="mc-wallet__acts">
      <NuxtLink class="mc-wallet__link" to="/me/wallet">
        查看收支<AppIcon name="chevron" :size="13" />
      </NuxtLink>
      <NuxtLink class="mc-wallet__link mc-wallet__link--quiet" to="/me/invite">
        邀请好友<AppIcon name="gift" :size="13" />
      </NuxtLink>
    </div>
  </section>
</template>

<script setup lang="ts">
const props = defineProps<{ assets: number; currency: string; hint: string }>()

const amount = computed(() => new Intl.NumberFormat('zh-CN').format(props.assets))
</script>
