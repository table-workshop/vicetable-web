<template>
  <main class="mlist">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" to="/me">←</NuxtLink>
      <h1 class="mlist__title">我的订单</h1>
    </header>

    <p v-if="loading && !loaded" class="mlist__state">正在取订单…</p>
    <p v-else-if="note" class="mlist__state">{{ note }}</p>
    <p v-else-if="empty" class="mlist__state">还没有订单。</p>

    <ul v-else class="mlist__rows">
      <li v-for="row in rows" :key="row.id" class="mlist__row order">
        <div class="order__top">
          <span class="order__id">订单 ID：{{ row.id }} · {{ stamp(row.created) }}</span>
          <span v-if="row.shopInfo" class="order__type">{{ typeName(row.shopInfo.type) }}</span>
        </div>
        <div class="order__body">
          <span class="order__title">{{ row.shopInfo?.title || '订单已失效' }}</span>
          <span class="order__price">{{ row.shopInfo?.price ?? '—' }} {{ currencyName }}</span>
        </div>
        <div v-if="row.shopInfo" class="order__acts">
          <NuxtLink
            v-if="row.shopInfo.type === 4 && row.shopInfo.cid"
            class="mlist__actbtn"
            :to="`/post/${row.shopInfo.cid}`"
          >查看购后内容</NuxtLink>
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
  </main>
</template>

<script setup lang="ts">
import { useOrders } from '~/composables/useOrders'

definePageMeta({ middleware: 'auth' })

const { rows, loading, loaded, note, empty, load, typeName } = useOrders()
const opener = useOpenChat()
const center = await useMeCenter()
const currencyName = computed(() => center.currency.value || '积分')

await load()
useHead({ title: '我的订单 · ViceTable' })

const stamp = (ts?: number) => (ts ? shanghaiMinute(ts) : '')
</script>