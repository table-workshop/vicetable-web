<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '我的订单' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">我的订单</h1>
    </header>

    <p v-if="loading && !loaded" class="mlist__state">正在取订单…</p>
    <p v-else-if="note" class="mlist__state">{{ note }}</p>
    <p v-else-if="empty" class="mlist__state">还没有订单。</p>

    <ul v-else class="mlist__rows">
      <li v-for="row in rows" :key="row.id" class="mlist__row order">
        <div class="order__top">
          <span class="order__id">订单 ID：{{ row.id }} · {{ stampMinute(row.created) }}</span>
          <span v-if="typeName(row.shopInfo?.type)" class="order__type">{{ typeName(row.shopInfo?.type) }}</span>
        </div>
        <div class="order__body">
          <NuxtLink v-if="row.shopInfo" class="order__title" :to="targetOf(row.shopInfo)">
            {{ Number(row.shopInfo.type) === 4 ? '付费内容' : row.shopInfo.title }}
          </NuxtLink>
          <span v-else class="order__title">[该商品已失效]</span>
          <span class="order__price">{{ row.shopInfo?.price ?? '—' }} {{ currencyName }}</span>
        </div>
        <div v-if="row.shopInfo" class="order__acts">
          <NuxtLink class="mlist__actbtn" :to="`/shop/${row.shopInfo.id}/text?from=me-orders`">查看购后内容</NuxtLink>
          <button
            v-if="row.shopInfo.uid"
            class="mlist__actbtn"
            type="button"
            :disabled="opener.busy.value"
            @click="opener.open(row.shopInfo.uid, '')"
          >联系卖家</button>
        </div>
      </li>
    </ul>

    <p v-if="opener.note.value" class="mlist__note">{{ opener.note.value }}</p>
  </main>
</template>

<script setup lang="ts">
/**
 * 我的订单 —— App `pages/user/order.vue`。
 * 行内：订单 ID + 秒级时间戳、商品类型徽标、标题（付费内容显示类型名）、价格、
 * 「查看购后内容」跳 `/shop/{id}/text`、「联系卖家」开私聊抽屉。
 */
import { useOrders } from '~/composables/useOrders'
import { useAppInfo } from '~/composables/useAppInfo'

definePageMeta({ middleware: 'auth' })

const { rows, loading, loaded, note, empty, load, typeName } = useOrders()
const opener = useOpenChat()
const { currencyName } = useAppInfo()

await load()
useHead({ title: '我的订单 · ViceTable' })


/** App：type!=4 跳商品详情，type==4 直接进购后内容 */
const targetOf = (shop: { id?: number; type?: number }) =>
  Number(shop.type) === 4 ? `/shop/${shop.id}/text?from=me-orders` : `/shop/${shop.id}?from=me-orders`
</script>