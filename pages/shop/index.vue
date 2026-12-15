<template>
  <main class="store">
    <section class="store-head">
      <div class="container">
        <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '商城' }]" />

        <div class="store-head__row">
          <div class="store-head__copy">
            <h1>商城</h1>
            <p class="store-lead">逛逛社区里在售的商品，找一个靠谱的卖家，或者把你的服务放上货架。</p>
          </div>
          <div class="store-head__stats">
            <div class="store-stat">
              <b>{{ loaded ? total : '—' }}</b>
              <span>{{ resultLabel }}</span>
            </div>
            <div class="store-stat">
              <b>{{ parents.length || '—' }}</b>
              <span>商品分类</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <div class="container store-layout">
      <aside class="store-side">
        <section class="store-filter" aria-label="商品分类">
          <div class="store-filter__head">
            <AppIcon name="grid" :size="16" />
            <h2>商品分类</h2>
          </div>
          <div class="store-filter__list">
            <button
              type="button"
              class="store-cat"
              :class="{ 'is-on': sort === 0 }"
              @click="pickSort(0)"
            >
              <span>全部大类</span>
              <AppIcon name="chevron" :size="13" />
            </button>
            <button
              v-for="parent in parents"
              :key="parent.id"
              type="button"
              class="store-cat"
              :class="{ 'is-on': sort === parent.id }"
              @click="pickSort(parent.id)"
            >
              <span>{{ parent.name }}</span>
              <AppIcon name="chevron" :size="13" />
            </button>
          </div>

          <div v-if="sort && children.length" class="store-subcats">
            <p class="store-subcats__title">细分</p>
            <div class="store-subcats__list">
              <button
                type="button"
                class="store-subcat"
                :class="{ 'is-on': subtype === 0 }"
                @click="pickSubtype(0)"
              >
                全部
              </button>
              <button
                v-for="child in children"
                :key="child.id"
                type="button"
                class="store-subcat"
                :class="{ 'is-on': subtype === child.id }"
                @click="pickSubtype(child.id)"
              >
                {{ child.name }}
              </button>
            </div>
          </div>

          <p v-if="categoriesNote" class="store-side__note">{{ categoriesNote }}</p>
        </section>

        <section class="store-promo">
          <h2>把你的商品放上货架</h2>
          <p>实体商品、源码或软件工具都可以发布，订单全程留痕。</p>
          <NuxtLink class="store-promo__btn" to="/shop/compose?from=me-shop">
            <AppIcon name="plus" :size="15" />
            发布商品
          </NuxtLink>
        </section>
      </aside>

      <section class="store-main" aria-label="商品列表">
        <form class="searchbox" role="search" @submit.prevent>
          <AppIcon class="searchbox__icon" name="search" :size="18" />
          <input v-model="keyword" type="search" placeholder="搜索商品、卖家或关键词" aria-label="搜索商品" />
          <button v-if="keyword" type="button" class="searchbox__clear" aria-label="清空搜索" @click="keyword = ''">
            <AppIcon name="close" :size="14" />
          </button>
        </form>

        <div id="shop-results" class="store-results" :aria-busy="loading">
          <div class="store-resulthead">
            <div>
              <h2>{{ activeLabel }}</h2>
              <p>
                共 {{ loaded ? total : '—' }} 件商品
                <span v-if="query"> · 搜索“{{ query }}”</span>
              </p>
            </div>
            <ListLoading v-if="loading && loaded" label="正在更新" />
          </div>

          <div v-if="loading && !loaded" class="shopgrid" aria-hidden="true">
            <div v-for="n in 3" :key="n" class="store-skeleton">
              <span class="store-skeleton__cover" />
              <span class="store-skeleton__line" />
              <span class="store-skeleton__line is-short" />
            </div>
          </div>

          <div v-else-if="items.length" class="shopgrid" :class="{ 'is-busy': loading }">
            <ShopCard v-for="(row, index) in items" :key="row.id" :row="row" :currency="currency" :priority="index < 3" />
          </div>

          <div v-else class="store-empty">
            <span class="store-empty__ico"><AppIcon name="bag" :size="26" /></span>
            <h2>{{ query ? '没有找到匹配的商品' : filterActive ? '这个分类暂时还没有商品' : '货架还是空的' }}</h2>
            <p>{{ query ? '换一个关键词，或者查看全部商品。' : filterActive ? '换个分类看看，或者先把你的商品发到这里。' : '等第一位卖家上架，或者你自己来发布一个。' }}</p>
            <button v-if="filterActive" type="button" class="store-empty__btn" @click="resetFilters">查看全部商品</button>
            <NuxtLink v-else class="store-empty__btn" to="/shop/compose?from=me-shop">发布商品</NuxtLink>
          </div>

          <UserPager
            v-if="loaded && !loading && totalPages > 1"
            class="store-pager"
            :page="page"
            :total-pages="totalPages"
            :total="total"
            label="件商品"
            @change="goPage"
          />

          <p v-if="note" class="store-note">{{ note }}</p>
        </div>
      </section>
    </div>
  </main>
</template>

<script setup lang="ts">
const {
  keyword,
  query,
  categoriesNote,
  parents,
  children,
  sort,
  subtype,
  items,
  page,
  total,
  totalPages,
  loading,
  loaded,
  note,
  pickSort,
  pickSubtype,
  resetFilters,
  goPage,
  load
} = useShopList()

const currency = '金币'
const filterActive = computed(() => Boolean(query.value || sort.value || subtype.value))
const resultLabel = computed(() => (filterActive.value ? '筛选结果' : '在售商品'))
const activeLabel = computed(() => {
  if (!sort.value) return '全部商品'
  return parents.value.find((item) => item.id === sort.value)?.name || '全部商品'
})

// useAsyncData 的回调必须返回非 undefined 的值；分类与列表状态本身已放进 useState，
// 这里返回一个明确的快照标记以避免 Nuxt 的 payload 警告。
await useAsyncData('shop-list-page', async () => {
  await load()
  return { loaded: loaded.value }
})

useHead({ title: '商城 · ViceTable' })
</script>
