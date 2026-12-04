<template>
  <MeSubpage
    title="我的钱包"
    :lead="`查看${currencyName}余额和最近的收支明细，点一笔可以复制交易号。`"
    icon="wallet"
    tone="cyan"
    active="wallet"
    :crumbs="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '我的钱包' }]"
    :stats="stats"
  >
    <section class="mp-wallet-hero">
      <span class="mp-wallet-hero__glow" aria-hidden="true" />
      <div class="mp-wallet-hero__copy">
        <p class="mp-wallet-hero__label">可用余额</p>
        <p class="mp-wallet-hero__amount">
          {{ balance }}<small>{{ currencyName }}</small>
        </p>
        <p class="mp-wallet-hero__hint">余额来自当前账户快照，进入页面时会自动刷新。</p>
      </div>
      <div class="mp-wallet-hero__figures">
        <span><b>{{ income }}</b>收入笔数</span>
        <span><b>{{ expense }}</b>支出笔数</span>
      </div>
    </section>

    <section class="mp-panel mp-panel--flush">
      <div class="mp-toolbar mp-toolbar--split">
        <div class="mp-tabs" role="tablist" aria-label="收支筛选">
          <button
            v-for="tab in filters"
            :key="tab.value"
            class="mp-tab"
            :class="{ 'is-active': filter === tab.value }"
            type="button"
            role="tab"
            :aria-selected="filter === tab.value"
            @click="filter = tab.value"
          >
            {{ tab.label }}
          </button>
        </div>
        <span class="mp-toolbar__hint">最近 {{ rows.length }} 笔</span>
      </div>

      <div class="mp-resultline">
        <span>{{ filterLabel }}</span>
        <span v-if="copied">{{ copied }}</span>
        <span v-else>点击明细复制交易号</span>
      </div>

      <MeSkeleton v-if="loading && !loaded" :rows="4" />

      <MeEmpty
        v-else-if="loaded && !rows.length"
        icon="wallet"
        title="还没有收支记录"
        lead="完成任务或在商城交易后，明细会出现在这里。"
      >
        <template #actions>
          <NuxtLink class="mp-btn mp-btn--quiet" to="/me/task">去做任务</NuxtLink>
        </template>
      </MeEmpty>

      <MeEmpty
        v-else-if="loaded && rows.length && !filtered.length"
        icon="filter"
        title="这个分类下没有明细"
        lead="切换到全部看看其他收入和支出。"
      >
        <template #actions>
          <button class="mp-btn mp-btn--quiet" type="button" @click="filter = 'all'">查看全部</button>
        </template>
      </MeEmpty>

      <ul v-else class="mp-pay-list">
        <li v-for="(row, i) in filtered" :key="row.outTradeNo || i">
          <button class="mp-pay" type="button" :aria-label="`复制交易号 ${row.outTradeNo || ''}`" @click="copyTrade(row)">
            <span class="mp-pay__icon" :class="{ 'is-add': isAdd(row) }" aria-hidden="true">
              <AppIcon :name="isAdd(row) ? 'plus' : 'send'" :size="16" />
            </span>
            <span class="mp-pay__body">
              <span class="mp-pay__subject">
                {{ row.subject || '收支' }}
                <em v-if="Number(row.status) === 0">未支付</em>
              </span>
              <span class="mp-pay__time">{{ stampDate(row.created) }}</span>
            </span>
            <span class="mp-pay__amount" :class="{ 'is-add': isAdd(row) }">
              {{ isAdd(row) ? '+' : '-' }}{{ row.totalAmount }}
            </span>
          </button>
        </li>
      </ul>

      <p v-if="rows.length" class="mp-note">仅展示当前接口返回的最近记录；网页端暂不支持充值。</p>
      <p v-if="loadNote" class="mp-note">{{ loadNote }}</p>
    </section>

    <template #aside>
      <section class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="wallet" :size="18" /></span>
        <h2>充值说明</h2>
        <p>网页端暂不提供充值入口，资产不足时请在 App 内完成充值后再回来。</p>
        <NuxtLink class="mp-textlink" to="/me/orders">查看订单 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
      <section class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="gift" :size="18" /></span>
        <h2>赚取资产</h2>
        <p>每日任务、签到和邀请好友都可以获得奖励。</p>
        <NuxtLink class="mp-textlink" to="/me/invite">邀请好友 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
    </template>
  </MeSubpage>
</template>

<script setup lang="ts">
import { copyText } from '~/utils/clipboard'
import { useAppInfo } from '~/composables/useAppInfo'
import type { PayLog } from '~/composables/usePayLogs'

definePageMeta({ middleware: 'auth' })

const auth = useAuth()
const { currencyName } = useAppInfo()

await auth.refresh()
const balance = computed(() => String(auth.user?.assets ?? 0))

const { rows, loading, loaded, note: loadNote, load } = usePayLogs()
await load()

const copied = useState<string>('wallet-copied', () => '')
onMounted(() => { copied.value = '' })

const filter = ref<'all' | 'add' | 'sub'>('all')
const filters = [
  { value: 'all', label: '全部' },
  { value: 'add', label: '收入' },
  { value: 'sub', label: '支出' },
] as const

const isAdd = (row: PayLog) => Boolean(row.isAdd)
const filtered = computed(() => rows.value.filter((row) => {
  if (filter.value === 'add') return isAdd(row)
  if (filter.value === 'sub') return !isAdd(row)
  return true
}))

const filterLabel = computed(() => filters.find((item) => item.value === filter.value)?.label || '全部')
const income = computed(() => rows.value.filter(isAdd).length)
const expense = computed(() => rows.value.filter((row) => !isAdd(row)).length)

const stats = computed(() => [
  { label: '可用余额', value: balance.value, unit: currencyName.value },
  { label: '收入笔数', value: income.value, unit: '笔' },
  { label: '明细总数', value: rows.value.length, unit: '笔' },
])

async function copyTrade(row: PayLog) {
  const id = String(row.outTradeNo || '')
  if (!id) {
    copied.value = '这笔明细没有交易号'
    return
  }
  copied.value = (await copyText(id)) ? '交易号已复制' : '交易号没复制成功'
}

useHead({ title: '我的钱包 · ViceTable' })
</script>
