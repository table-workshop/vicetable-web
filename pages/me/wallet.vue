<template>
  <main class="mlist">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" to="/me">← 我的</NuxtLink>
      <h1 class="mlist__title">收支明细</h1>
    </header>

    <section class="pay-balance">
      <p class="pay-balance__num">{{ formatNumber(auth.user?.assets) }}</p>
      <p class="pay-balance__unit">{{ currencyName }}</p>
    </section>

    <p v-if="loading && !loaded" class="mlist__state">正在取…</p>
    <p v-else-if="!rows.length && note" class="mlist__state">{{ note }}</p>
    <p v-else-if="loaded && !rows.length" class="mlist__state">暂时没有数据</p>

    <ul v-if="rows.length" class="pay-rows">
      <li v-for="(row, i) in rows" :key="row.outTradeNo || i" class="pay-row">
        <div class="pay-row__body">
          <p class="pay-row__subject">
            {{ row.subject || '收支' }}
            <span v-if="Number(row.status) === 0" class="pay-row__unpaid">未支付</span>
          </p>
          <p class="pay-row__time">{{ stampDate(row.created) }}</p>
        </div>
        <p class="pay-row__amount" :class="{ 'is-add': isAdd(row) }">
          {{ isAdd(row) ? '+' : '-' }}{{ row.totalAmount }}
        </p>
      </li>
    </ul>
  </main>
</template>

<script setup lang="ts">
/** 收支明细。对齐 App `pages/user/assets.vue` 的账单区（余额取自登录态）。 */
definePageMeta({ middleware: 'auth' })

const auth = useAuth()
const center = await useMeCenter()
const currencyName = computed(() => center.currency.value || '积分')

const { rows, loading, loaded, note, load } = usePayLogs()
await load()

const isAdd = (row: { isAdd?: boolean | number }) => Boolean(row.isAdd)

useHead({ title: '收支明细 · ViceTable' })
</script>