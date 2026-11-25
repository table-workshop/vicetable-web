<template>
  <section v-if="paid" class="pd-shop">
    <p class="pd-shop__label">付费内容</p>
    <div class="pd__body rt" v-html="html" />
    <p v-if="isMd === 1" class="pd-shop__note">这段是 Markdown 原文渲染。</p>
  </section>
  <section v-else-if="item" class="pd-shop">
    <p class="pd-shop__label">付费后查看</p>
    <p class="pd-shop__price">
      {{ item.price }} {{ currencyName }}
      <span v-if="vipOn" class="pd-shop__vip">会员价 {{ vipPrice }} {{ currencyName }}</span>
    </p>
    <button v-if="!bought" class="pill pill--fill" type="button" :disabled="busy" @click="emit('buy')">
      {{ buyLabel }}
    </button>
    <p v-else class="pd-shop__note">已购买，内容正在取回。</p>
  </section>
</template>

<script setup lang="ts">
import type { StarShopItem } from '~/types/starpro'

const props = defineProps<{
  item: StarShopItem | null
  paid: boolean
  bought: boolean
  vipOn: boolean
  vipPrice: number
  currencyName: string
  isMd: number
  busy: boolean
  html: string
}>()

const emit = defineEmits<{ buy: [] }>()

const buyLabel = computed(() => (props.busy ? '处理中' : '立即购买'))
</script>
