<script setup lang="ts">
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
const { shop, seller, html, vipPrice, pending } = await useShopDetail(id)
if (!shop.value) {
  throw createError({ statusCode: 404, statusMessage: '商品不存在' })
}
const price = computed(() => Number(shop.value?.price || 0))

function contact() {
  const uid = Number(shop.value?.uid || 0)
  if (!uid) return
  opener.open(uid, seller.value?.name || '')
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
          <strong>{{ price }}</strong> {{ currencyName }}
          <span v-if="vipPrice" class="sd__vip">会员价 {{ vipPrice }} {{ currencyName }}</span>
        </p>
        <p class="sd__meta">
          已售 {{ shop.sellNum || 0 }}
          <span v-if="Number(shop.num) === -1">库存不限</span>
          <span v-else>剩余 {{ shop.num ?? 0 }}</span>
          <span v-if="Number(shop.status) === 0" class="sd__tag">待审核</span>
          <span v-else-if="Number(shop.status) === 2" class="sd__tag sd__tag--off">已禁用</span>
        </p>
      </section>

      <section v-if="html" class="sd__body" v-html="html" />

      <section class="sd__seller">
        <NuxtLink v-if="shop.uid" class="sd__sellerlink" :to="`/user/${shop.uid}`">
          <img v-if="seller?.avatar" class="sd__avatar" :src="seller.avatar" :alt="seller?.name || '卖家头像'">
          <span>{{ seller?.name || '卖家' }}</span>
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