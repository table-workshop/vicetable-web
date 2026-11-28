<script setup lang="ts">
/**
 * 商品详情 —— App `pages/shop/shopinfo.vue` 的网页版。
 * 价格口径同 App：只有会员看折扣价，非会员只显示原价；库存原样显示。
 */
import { useShopDetail } from '~/composables/useShopDetail'
import { useAppInfo } from '~/composables/useAppInfo'

const route = useRoute()
const opener = useOpenChat()
const id = Number(route.params.id)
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

useHead({ title: computed(() => (shop.value?.title ? shop.value.title + ' · ViceTable' : '商品详情 · ViceTable')) })
</script>

<template>
  <main class="mlist sd">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" to="/">返回</NuxtLink>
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
        <NuxtLink v-if="shop.uid" class="sd__sellerlink" :to="`/user/${shop.uid}`">
          <img v-if="seller?.avatar" class="sd__avatar" :src="seller.avatar" :alt="sellerName">
          <span>{{ sellerName }}</span>
        </NuxtLink>
        <p class="sd__note">网页端不接支付渠道，购买请先联系卖家。</p>
      </section>

      <div class="sd__acts">
        <button class="mlist__actbtn" :disabled="opener.busy.value" @click="contact">联系卖家</button>
        <NuxtLink class="mlist__actbtn" :to="`/report?from=${encodeURIComponent(`/shop/${id}`)}`">举报商品</NuxtLink>
      </div>
    </template>
  </main>
</template>