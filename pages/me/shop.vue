<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '我的店铺' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">我的店铺</h1>
    </header>

    <div class="shop__acts">
      <NuxtLink class="mlist__actbtn" to="/shop/compose?from=me-shop">发布商品</NuxtLink>
      <NuxtLink class="mlist__actbtn" to="/me/sellorders">卖出订单</NuxtLink>
    </div>

    <p v-if="loading && !loaded" class="mlist__state">正在取店铺…</p>
    <p v-else-if="note" class="mlist__note">{{ note }}</p>
    <p v-else-if="loaded && !items.length" class="mlist__state">店铺里还没有商品。</p>

    <ul v-else class="shop">
      <li v-for="row in items" :key="row.id" class="shop__card">
        <img v-if="row.imgurl" class="shop__cover" :src="row.imgurl" alt="" loading="lazy" />
        <div class="shop__body">
          <p class="shop__title">{{ row.title || '无标题商品' }}</p>
          <p class="shop__meta">
            <span class="shop__price">{{ shownPrice(row) }} {{ currencyName }}</span>
            <span v-if="Number(row.status) === 0" class="shop__tag is-wait">待审核</span>
            <span v-else-if="Number(row.status) === 2" class="shop__tag is-off">已禁用</span>
            <span v-if="row.num !== undefined && row.num !== -1" class="shop__tag">库存 {{ row.num }}</span>
            <span v-if="row.sellNum" class="shop__tag">销量 {{ row.sellNum }}</span>
          </p>
          <div class="shop__acts">
            <NuxtLink class="mlist__actbtn" :to="`/shop/compose?id=${row.id}&from=me-shop`">编辑</NuxtLink>
            <button class="shop__del" type="button" :disabled="busyId === row.id" @click="remove(row)">删除</button>
          </div>
        </div>
      </li>
    </ul>

    <button
      v-if="items.length && !done"
      class="mlist__more"
      type="button"
      :disabled="loading"
      @click="more"
    >
      加载更多
    </button>
  </main>
</template>

<script setup lang="ts">
import { useMyShops } from '~/composables/useMyShops'
import { useAppInfo } from '~/composables/useAppInfo'

definePageMeta({ middleware: 'auth' })

const auth = useAuth()
const { currencyName } = useAppInfo()

const { list, busyId, remove } = useMyShops()
const { items, loading, loaded, done, note, more } = list

await list.reload()
useHead({ title: '我的店铺 · ViceTable' })

/** App `shopItem.vue`：只有 `isvip==1` 才按 `parseInt(price * vipDiscount)` 显示折扣价 */
const isVip = computed(() => Number(auth.user?.isvip || 0) > 0)
const shownPrice = (row: { price?: number | string; vipDiscount?: number | string }) => {
  const price = Number(row.price ?? 0)
  const discount = Number(row.vipDiscount ?? 0)
  return isVip.value && discount > 0 && discount < 1 ? Math.floor(price * discount) : price
}
</script>