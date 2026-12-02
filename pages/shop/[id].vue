<script setup lang="ts">
/**
 * 商品详情 —— App `pages/shop/shopinfo.vue` 的网页版。
 * App 只有「咨询卖家 / 立即购买」两个动作：立即购买进确认订单页，不在详情页直接扣款。
 */
import { useShopDetail } from '~/composables/useShopDetail'
import { useAppInfo } from '~/composables/useAppInfo'

const route = useRoute()
const opener = useOpenChat()
const auth = useAuth()
const id = Number(route.params.id)
const source = shopSource(route.query.from)
definePageMeta({ key: route => route.path })
if (!Number.isFinite(id) || id <= 0) {
  throw createError({ statusCode: 404, statusMessage: '商品不存在' })
}

const { currencyName } = useAppInfo()
const { shop, seller, sellerName, price, html, vipPrice, pending } = await useShopDetail(id)
if (!shop.value) {
  throw createError({ statusCode: 404, statusMessage: '商品不存在' })
}

function contact() {
  const uid = Number(shop.value?.uid || 0)
  if (!uid) return
  opener.open(uid, sellerName.value)
}

/** 自己的商品：App `shopItem.vue` 在卡片上给「编辑」，详情页换成卖家自己的两组动作 */
const mine = computed(() => Number(auth.user?.uid || 0) === Number(shop.value?.uid || 0))

/** 从我的订单、售出订单或我的店铺进来时，面包屑保留原父级。 */
const crumbs = computed(() => [
  ...shopTrail(source),
  { label: shop.value?.title || '商品详情' },
])
const editSource = computed(() => (source === 'me-shop' ? 'me-shop' : 'shop'))

useHead({ title: computed(() => (shop.value?.title ? shop.value.title + ' · ViceTable' : '商品详情 · ViceTable')) })
</script>

<template>
  <main class="mlist sd">
    <PageCrumb :items="crumbs" />
    <header class="mlist__head">
      <h1 class="mlist__title">商品详情</h1>
    </header>

    <p v-if="pending" class="mlist__state">正在取商品…</p>

    <template v-else-if="shop">
      <figure v-if="shop.imgurl" class="sd__cover">
        <img :src="shop.imgurl" :alt="shop.title || '商品封面'" loading="lazy">
      </figure>

      <section class="sd__head">
        <h2 class="sd__title">{{ shop.title || '未命名商品' }}</h2>
        <p class="sd__price">
          <template v-if="vipPrice">
            <s class="sd__old">{{ price }} {{ currencyName }}</s>
            <span class="sd__vip">VIP特权</span>
          </template>
          <strong>{{ vipPrice || price }}</strong> {{ currencyName }}
        </p>
        <p class="sd__meta">
          已售 {{ shop.sellNum || 0 }}
          <span>库存 {{ shop.num ?? 0 }}</span>
        </p>
      </section>

      <section v-if="html" class="sd__body" v-html="html" />

      <section class="sd__seller">
        <NuxtLink v-if="shop.uid" class="sd__sellerlink" :to="`/user/${shop.uid}?from=shop`">
          <img v-if="seller?.avatar" class="sd__avatar" :src="seller.avatar" :alt="sellerName">
          <span>{{ sellerName }}</span>
        </NuxtLink>
        <NuxtLink class="sd__report" :to="`/report?from=${encodeURIComponent(route.fullPath)}`">举报商品</NuxtLink>
      </section>

      <div class="sd__acts">
        <template v-if="mine">
          <NuxtLink class="mlist__actbtn" :to="`/shop/compose?id=${id}&from=${editSource}`">编辑商品</NuxtLink>
          <NuxtLink class="mlist__actbtn" to="/me/sellorders">卖出订单</NuxtLink>
        </template>
        <template v-else>
          <button class="mlist__actbtn" :disabled="opener.busy.value" @click="contact">咨询卖家</button>
          <NuxtLink class="mlist__actbtn sd__buy" :to="shopPath(id, '/order', source)">立即购买</NuxtLink>
        </template>
      </div>
      <p v-if="opener.note.value" class="mlist__note">{{ opener.note.value }}</p>
    </template>
  </main>
</template>
