<template>
  <main>
    <section class="page-head">
      <div class="container">
        <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '商城' }]" />
        <h1>商城</h1>
        <p class="page-head__lead">逛逛社区里在售的商品，选一个分类，或者直接搜。</p>

        <form class="search" role="search" @submit.prevent>
          <label class="visually-hidden" for="shop-q">搜索商品</label>
          <input id="shop-q" v-model="keyword" type="search" placeholder="搜索商品" autocomplete="off" />
        </form>

        <nav class="search-tabs" aria-label="商品大类">
          <button type="button" class="search-tabs__btn" :class="{ 'is-on': !sort }" @click="pickSort(0)">
            全部大类
          </button>
          <button
            v-for="type in parents"
            :key="type.id"
            type="button"
            class="search-tabs__btn"
            :class="{ 'is-on': sort === type.id }"
            @click="pickSort(type.id)"
          >
            {{ type.name }}
          </button>
        </nav>

        <nav v-if="children.length" class="shop-subtypes" aria-label="商品子类">
          <button
            type="button"
            class="shop-subtypes__btn"
            :class="{ 'is-on': !subtype }"
            @click="pickSubtype(0)"
          >
            全部
          </button>
          <button
            v-for="type in children"
            :key="type.id"
            type="button"
            class="shop-subtypes__btn"
            :class="{ 'is-on': subtype === type.id }"
            @click="pickSubtype(type.id)"
          >
            {{ type.name }}
          </button>
        </nav>

        <p v-if="categoriesNote" class="shop-filter__note">{{ categoriesNote }}</p>
      </div>
    </section>

    <section class="section section--tight">
      <div class="container">
        <p v-if="loading && !loaded" class="empty empty--panel">正在取商品…</p>
        <p v-else-if="!items.length && note" class="empty empty--panel">{{ note }}</p>
        <p v-else-if="!items.length" class="empty empty--panel">暂时没有商品</p>

        <div v-else class="shopgrid">
          <ShopCard
            v-for="(row, index) in items"
            :key="row.id"
            :row="row"
            :currency="currencyName"
            :priority="index === 0"
          />
        </div>

        <div v-if="items.length" class="more-row">
          <button v-if="!done" class="pill nowrap" type="button" :disabled="loading" @click="more">
            {{ moreText }}
          </button>
          <span v-else>没有更多数据了</span>
        </div>

        <p v-if="items.length && note" class="shop-note">{{ note }}</p>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
/**
 * 商城列表，对齐 App `pages/shop/shop.vue`：搜索、大类/子类筛选、每页 6 条、加载更多、空态。
 * 取数与筛选状态在 `useShopList`，卡片在 `ShopCard`。
 */
import { useShopList } from '~/composables/useShopList'
import { useAppInfo } from '~/composables/useAppInfo'

const {
  keyword,
  categoriesNote,
  parents,
  children,
  sort,
  subtype,
  items,
  loading,
  loaded,
  done,
  note,
  more,
  pickSort,
  pickSubtype,
  load
} = useShopList()
const { currencyName } = useAppInfo()
const moreText = computed(() => (loading.value ? '加载中…' : '加载更多'))

await load()

useHead({ title: '商城 · ViceTable' })
</script>