<template>
  <section v-if="bought" class="pd-shop">
    <p class="pd-shop__label">付费内容</p>
    <PostRichBody v-if="html" class="pd__body" :html="html" />
    <p v-else-if="pulling" class="pd-shop__note">已购买，正文正在取回。</p>
    <template v-else-if="!pulled">
      <p class="pd-shop__note">已购买，正文没取回来。</p>
      <button class="pill" type="button" :disabled="busy" @click="emit('retry')">再取一次</button>
    </template>
    <p v-else class="pd-shop__note">已购买，正文内容为空。</p>
  </section>
  <section v-else-if="item" class="pd-shop">
    <p class="pd-shop__label">付费后查看</p>
    <p class="pd-shop__price">
      {{ item.price }} {{ currencyName }}
      <span v-if="vipOn" class="pd-shop__vip">会员价 {{ vipPrice }} {{ currencyName }}</span>
    </p>
    <button class="pill pill--fill" type="button" :disabled="busy" @click="emit('buy')">
      {{ buyLabel }}
    </button>
  </section>
</template>

<script setup lang="ts">
import type { StarShopItem } from '~/types/starpro'

const props = defineProps<{
  item: StarShopItem | null
  bought: boolean
  vipOn: boolean
  vipPrice: number
  currencyName: string
  busy: boolean
  html: string
  pulled: boolean
  pulling: boolean
}>()

const emit = defineEmits<{ buy: []; retry: [] }>()

const buyLabel = computed(() => (props.busy ? '处理中' : '立即购买'))
</script>