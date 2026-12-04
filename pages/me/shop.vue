<template>
  <MeSubpage
    title="我的店铺"
    lead="管理上架中的商品，查看库存和销量，也可以继续发布新的服务。"
    icon="bag"
    tone="gold"
    active="shop"
    :crumbs="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '我的店铺' }]"
    :stats="stats"
  >
    <template #actions>
      <NuxtLink class="mp-btn mp-btn--primary" to="/shop/compose?from=me-shop">
        <AppIcon name="plus" :size="16" />
        发布商品
      </NuxtLink>
    </template>

    <section class="mp-panel mp-panel--flush">
      <div class="mp-resultline">
        <span>店铺商品</span>
        <span v-if="loaded">已载入 {{ items.length }} 件</span>
        <span v-else>正在整理</span>
      </div>

      <MeSkeleton v-if="loading && !loaded" :rows="2" />

      <MeEmpty
        v-else-if="!items.length && note"
        icon="lock"
        title="店铺没有取回来"
        :lead="note"
      >
        <template #actions>
          <button class="mp-btn mp-btn--quiet" type="button" @click="reload">再试一次</button>
        </template>
      </MeEmpty>

      <MeEmpty
        v-else-if="loaded && !items.length"
        icon="bag"
        title="货架上还没有商品"
        lead="实体商品、源码或软件工具都可以发布，订单全程留痕。"
      >
        <template #actions>
          <NuxtLink class="mp-btn mp-btn--primary" to="/shop/compose?from=me-shop">发布第一件商品</NuxtLink>
        </template>
      </MeEmpty>

      <ul v-else class="mp-shop-grid">
        <li v-for="row in items" :key="row.id" class="mp-shop">
          <NuxtLink class="mp-shop__cover" :to="`/shop/${row.id}?from=me-shop`">
            <img v-if="row.imgurl" :src="row.imgurl" alt="" loading="lazy" />
            <span v-else class="mp-shop__cover-empty" aria-hidden="true"><AppIcon name="bag" :size="28" /></span>
            <span v-if="Number(row.status) === 0" class="mp-shop__badge is-wait">待审核</span>
            <span v-else-if="Number(row.status) === 2" class="mp-shop__badge is-off">已禁用</span>
          </NuxtLink>

          <div class="mp-shop__body">
            <NuxtLink class="mp-shop__title" :to="`/shop/${row.id}?from=me-shop`">
              {{ row.title || '无标题商品' }}
            </NuxtLink>

            <p class="mp-shop__price">
              <strong>{{ shownPrice(row) }}</strong>
              <span>{{ currencyName }}</span>
            </p>

            <p class="mp-shop__meta">
              <span v-if="row.num !== undefined && row.num !== -1">库存 {{ row.num }}</span>
              <span v-else>库存不限</span>
              <span>已售 {{ row.sellNum || 0 }}</span>
            </p>
          </div>

          <div class="mp-shop__acts">
            <NuxtLink class="mp-btn mp-btn--quiet mp-btn--sm" :to="`/shop/compose?id=${row.id}&from=me-shop`">
              <AppIcon name="edit" :size="14" />
              编辑
            </NuxtLink>
            <button class="mp-btn mp-btn--danger mp-btn--sm" type="button" :disabled="busyId === row.id" @click="remove(row)">
              <AppIcon name="trash" :size="14" />
              {{ busyId === row.id ? '删除中' : '删除' }}
            </button>
          </div>
        </li>
      </ul>

      <div v-if="items.length && !done" class="mp-more-wrap">
        <button class="mp-more" type="button" :disabled="loading" @click="more">
          {{ loading ? '正在加载' : '加载更多' }}
        </button>
      </div>
      <p v-if="items.length && note" class="mp-note">{{ note }}</p>
    </section>

    <template #aside>
      <section class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="file" :size="18" /></span>
        <h2>卖出订单</h2>
        <p>买家下单后，在卖出订单里查看进度和交付信息。</p>
        <NuxtLink class="mp-textlink" to="/me/sellorders">查看卖出订单 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
      <section class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="bag" :size="18" /></span>
        <h2>逛逛商城</h2>
        <p>看看其他卖家的商品，了解当前的定价和描述方式。</p>
        <NuxtLink class="mp-textlink" to="/shop">进入商城 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
    </template>
  </MeSubpage>
</template>

<script setup lang="ts">
import { useMyShops } from '~/composables/useMyShops'
import { useAppInfo } from '~/composables/useAppInfo'

definePageMeta({ middleware: 'auth' })

const auth = useAuth()
const { currencyName } = useAppInfo()
const { list, busyId, remove } = useMyShops()
const { items, loading, loaded, done, note, more, reload } = list

await list.reload()
useHead({ title: '我的店铺 · ViceTable' })

const isVip = computed(() => Number(auth.user?.isvip || 0) > 0)
const shownPrice = (row: { price?: number | string; vipDiscount?: number | string }) => {
  const price = Number(row.price ?? 0)
  const discount = Number(row.vipDiscount ?? 0)
  return isVip.value && discount > 0 && discount < 1 ? Math.floor(price * discount) : price
}

const stats = computed(() => {
  const pending = items.value.filter((row) => Number(row.status) === 0).length
  const sold = items.value.reduce((sum, row) => sum + Number(row.sellNum || 0), 0)
  return [
    { label: '当前商品', value: items.value.length, unit: '件' },
    { label: '累计销量', value: sold, unit: '件' },
    { label: '待审核', value: pending, unit: '件' },
  ]
})
</script>
