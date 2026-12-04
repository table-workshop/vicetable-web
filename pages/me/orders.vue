<template>
  <MeSubpage
    title="我的订单"
    lead="在商城购买的商品和内容都记在这里，随时回来查看或联系卖家。"
    icon="file"
    tone="gold"
    active="orders"
    :crumbs="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '我的订单' }]"
    :stats="stats"
  >
    <section class="mp-panel mp-panel--flush">
      <div class="mp-toolbar mp-toolbar--split">
        <div class="mp-tabs" role="tablist" aria-label="订单类型">
          <button
            class="mp-tab"
            :class="{ 'is-active': filterType === 'all' }"
            type="button"
            role="tab"
            :aria-selected="filterType === 'all'"
            @click="filterType = 'all'"
          >
            全部
          </button>
          <button
            v-for="type in typeOptions"
            :key="type.value"
            class="mp-tab"
            :class="{ 'is-active': filterType === type.value }"
            type="button"
            role="tab"
            :aria-selected="filterType === type.value"
            @click="filterType = type.value"
          >
            {{ type.label }}
          </button>
        </div>

        <div class="searchbox searchbox--compact mp-search" role="search">
          <AppIcon class="searchbox__icon" name="search" :size="16" />
          <input v-model="search" type="search" placeholder="搜索订单或商品" aria-label="搜索订单" />
          <button v-if="search" class="searchbox__clear" type="button" aria-label="清空搜索" @click="search = ''">
            <AppIcon name="close" :size="13" />
          </button>
        </div>
      </div>

      <div class="mp-resultline">
        <span>{{ filterLabel }}</span>
        <span v-if="loaded">共 {{ filtered.length }} 笔</span>
        <span v-else>正在整理</span>
      </div>

      <MeSkeleton v-if="loading && !loaded" :rows="3" />

      <MeEmpty
        v-else-if="!rows.length && note"
        icon="lock"
        title="订单没有取回来"
        :lead="note"
      >
        <template #actions>
          <button class="mp-btn mp-btn--quiet" type="button" @click="load">再试一次</button>
        </template>
      </MeEmpty>

      <MeEmpty
        v-else-if="empty"
        icon="file"
        title="还没有订单"
        lead="在商城买过的商品会出现在这里，去逛逛也可以。"
      >
        <template #actions>
          <NuxtLink class="mp-btn mp-btn--primary" to="/shop">去商城看看</NuxtLink>
        </template>
      </MeEmpty>

      <MeEmpty
        v-else-if="loaded && !filtered.length"
        icon="search"
        title="没有符合条件的订单"
        lead="换个类型或搜索词再看看。"
      >
        <template #actions>
          <button class="mp-btn mp-btn--quiet" type="button" @click="resetFilters">查看全部订单</button>
        </template>
      </MeEmpty>

      <ul v-else class="mp-order-list">
        <li v-for="row in filtered" :key="row.id" class="mp-order">
          <div class="mp-order__top">
            <span class="mp-order__id">订单 #{{ row.id }}</span>
            <span class="mp-order__time">{{ stampMinute(row.created) }}</span>
            <span v-if="typeName(row.shopInfo?.type)" class="mp-order__type">{{ typeName(row.shopInfo?.type) }}</span>
          </div>

          <div class="mp-order__body">
            <div class="mp-order__copy">
              <NuxtLink v-if="row.shopInfo" class="mp-order__title" :to="targetOf(row.shopInfo)">
                {{ Number(row.shopInfo.type) === 4 ? '付费内容' : row.shopInfo.title || '未命名商品' }}
              </NuxtLink>
              <span v-else class="mp-order__title is-muted">该商品已失效</span>
              <p class="mp-order__sub">
                <span v-if="row.shopInfo?.title && Number(row.shopInfo.type) === 4">内容已解锁，可直接查看</span>
                <span v-else>订单已完成，可查看购后内容</span>
              </p>
            </div>

            <p class="mp-order__price">
              <strong>{{ row.shopInfo?.price ?? '—' }}</strong>
              <span>{{ currencyName }}</span>
            </p>
          </div>

          <div v-if="row.shopInfo" class="mp-order__acts">
            <NuxtLink class="mp-btn mp-btn--quiet mp-btn--sm" :to="`/shop/${row.shopInfo.id}/text?from=me-orders`">
              <AppIcon name="eye" :size="14" />
              查看购后内容
            </NuxtLink>
            <button
              v-if="row.shopInfo.uid"
              class="mp-btn mp-btn--quiet mp-btn--sm"
              type="button"
              :disabled="opener.busy.value"
              @click="opener.open(row.shopInfo.uid, '')"
            >
              <AppIcon name="message" :size="14" />
              联系卖家
            </button>
          </div>
        </li>
      </ul>

      <p v-if="note && rows.length" class="mp-note">{{ note }}</p>
      <p v-if="opener.note.value" class="mp-note">{{ opener.note.value }}</p>
    </section>

    <template #aside>
      <section class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="shield" :size="18" /></span>
        <h2>订单说明</h2>
        <p>订单只展示购买记录，退款和售后请联系卖家或站点管理员处理。</p>
        <NuxtLink class="mp-textlink" to="/me/sellorders">查看卖出订单 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
      <section class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="bag" :size="18" /></span>
        <h2>继续逛逛</h2>
        <p>看看最近上架的商品和服务，找到下一件需要的工具。</p>
        <NuxtLink class="mp-textlink" to="/shop">进入商城 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
    </template>
  </MeSubpage>
</template>

<script setup lang="ts">
import { useOrders } from '~/composables/useOrders'
import { useAppInfo } from '~/composables/useAppInfo'

definePageMeta({ middleware: 'auth' })

const { rows, loading, loaded, note, empty, load, typeName } = useOrders()
const opener = useOpenChat()
const { currencyName } = useAppInfo()

await load()
useHead({ title: '我的订单 · ViceTable' })

const search = ref('')
const filterType = ref<'all' | number>('all')

const typeOptions = computed(() => {
  const map = new Map<number, string>()
  for (const row of rows.value) {
    const type = Number(row.shopInfo?.type || 0)
    const label = typeName(type)
    if (type && label) map.set(type, label)
  }
  return [...map.entries()].map(([value, label]) => ({ value, label }))
})

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return rows.value.filter((row) => {
    const type = Number(row.shopInfo?.type || 0)
    if (filterType.value !== 'all' && type !== filterType.value) return false
    if (!q) return true
    return [row.id, row.shopInfo?.title, typeName(type)]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(q))
  })
})

const filterLabel = computed(() => {
  if (filterType.value === 'all') return search.value ? '搜索结果' : '全部订单'
  return typeName(Number(filterType.value)) || '订单'
})

const stats = computed(() => {
  const total = rows.value.reduce((sum, row) => sum + Number(row.shopInfo?.price || 0), 0)
  const latest = rows.value[0]?.created
  return [
    { label: '订单总数', value: rows.value.length, unit: '笔' },
    { label: '累计支出', value: Number.isFinite(total) ? total : 0, unit: currencyName.value },
    { label: '最近下单', value: latest ? stampDate(latest) : '—' },
  ]
})

function resetFilters() {
  search.value = ''
  filterType.value = 'all'
}

/** type!=4 跳商品详情，type==4 直接进购后内容 */
const targetOf = (shop: { id?: number; type?: number }) =>
  Number(shop.type) === 4 ? `/shop/${shop.id}/text?from=me-orders` : `/shop/${shop.id}?from=me-orders`
</script>
