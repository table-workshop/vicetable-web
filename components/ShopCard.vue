<template>
  <NuxtLink class="scard" :to="`/shop/${row.id}`">
    <span class="scard__cover" :class="{ 'is-blank': !row.imgurl }">
      <img
        v-if="row.imgurl"
        :src="row.imgurl"
        :alt="row.title || '商品封面'"
        :loading="priority ? 'eager' : 'lazy'"
        :fetchpriority="priority ? 'high' : 'auto'"
        decoding="async"
      />
    </span>
    <span class="scard__body">
      <span class="scard__title">{{ row.title || '无标题商品' }}</span>
      <span class="scard__foot">
        <span class="scard__price">{{ price }}<span class="scard__cur"> {{ currency }}</span></span>
        <span class="scard__sell">销量 {{ Number(row.sellNum || 0) }}</span>
      </span>
    </span>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { StarShopRow } from '~/types/starpro'

/**
 * 商品卡，对齐 App `pages/components/shopItem.vue`：
 * 封面 + 两行标题 + 价格 + 销量；会员按 `parseInt(price * vipDiscount)` 显示折扣价。
 */
const props = defineProps<{ row: StarShopRow; currency: string; priority?: boolean }>()

const auth = useAuth()

const price = computed(() => {
  const base = Number(props.row.price ?? 0)
  const off = Number(props.row.vipDiscount ?? 0)
  const isVip = Number(auth.user?.isvip || 0) > 0
  if (isVip && off > 0 && off < 1) return Math.floor(base * off)
  return props.row.price ?? 0
})
</script>