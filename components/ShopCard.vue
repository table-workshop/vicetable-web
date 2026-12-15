<template>
  <NuxtLink class="scard" :to="`/shop/${row.id}`">
    <span class="scard__media">
      <span class="scard__cover" :class="{ 'is-blank': !row.imgurl }">
        <DawnImage
          v-if="row.imgurl"
          :src="row.imgurl"
          :alt="row.title || '商品封面'"
          :loading="priority ? 'eager' : 'lazy'"
          :fetchpriority="priority ? 'high' : 'auto'"
          decoding="async"
        />
      </span>
      <span class="scard__badges">
        <span class="scard__type">{{ typeLabel }}</span>
        <span v-if="vipPrice" class="scard__vip">VIP 价</span>
      </span>
    </span>

    <span class="scard__body">
      <span class="scard__title">{{ row.title || '无标题商品' }}</span>

      <span class="scard__seller">
        <span class="scard__ava">
          <img v-if="sellerAvatar" :src="sellerAvatar" :alt="sellerName" loading="lazy" decoding="async" />
          <span v-else>{{ sellerInitial }}</span>
          <UserVerifyBadge v-if="sellerVerified" :verified-name="sellerVerifiedName" />
        </span>
        <span class="scard__sname">{{ sellerName }}</span>
        <UserBadges :level="sellerLevel" :vip="sellerVip" :show-level="false" />
      </span>

      <span class="scard__foot">
        <span class="scard__price">
          {{ price }}<span class="scard__cur"> {{ currency }}</span>
          <span v-if="vipPrice" class="scard__old">{{ basePrice }}</span>
        </span>
        <span class="scard__sell">已售 {{ Number(row.sellNum || 0) }} · 库存 {{ Number(row.num || 0) }}</span>
      </span>
    </span>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { StarShopRow } from '~/types/starpro'
import { levelOf } from '~/utils/formatApp'
import { initialUpper } from '~/utils/text'

/**
 * 商城商品卡：封面 + 类型/会员标签 + 标题 + 卖家 + 价格/库存。
 * 会员按 `parseInt(price * vipDiscount)` 显示折扣价。
 */
const props = defineProps<{ row: StarShopRow; currency: string; priority?: boolean }>()

const auth = useAuth()

const basePrice = computed(() => Number(props.row.price ?? 0))
const vipPrice = computed(() => {
  const off = Number(props.row.vipDiscount ?? 0)
  const isVip = Number(auth.user?.isvip || 0) > 0
  return isVip && off > 0 && off < 1 ? Math.floor(basePrice.value * off) : 0
})
const price = computed(() => (vipPrice.value || props.row.price || 0))

const sellerName = computed(() => props.row.userJson?.name || '社区卖家')
const sellerAvatar = computed(() => String(props.row.userJson?.avatar || ''))
const sellerInitial = computed(() => initialUpper(sellerName.value))
const sellerLevel = computed(() => levelOf(Number(props.row.userJson?.experience || 0)))
const sellerVip = computed(() => Number(props.row.userJson?.isvip || 0) > 0)
const sellerVerified = computed(() => Number(props.row.userJson?.lvrz || 0) > 0)
const sellerVerifiedName = computed(() => props.row.userJson?.lvrzName || '')
const typeLabel = computed(() => ['实体商品', '源码', '软件工具', '付费阅读'][Number(props.row.type || 1) - 1] || '商品')
</script>
