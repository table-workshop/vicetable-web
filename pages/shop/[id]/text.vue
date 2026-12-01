<script setup lang="ts">
/**
 * 商品购后内容 —— App `pages/shop/shoptext.vue` 的网页版。
 * 订单页「查看购后内容」跳到这里，内容由 `SProShop/shopInfo` 的 `value` 提供。
 */
import { useShopText } from '~/composables/useShopText'

const route = useRoute()
const id = Number(route.params.id)
definePageMeta({ middleware: 'auth', key: route => route.path })
if (!Number.isFinite(id) || id <= 0) {
  throw createError({ statusCode: 404, statusMessage: '商品不存在' })
}

const { title, html, pending } = await useShopText(id)

useHead({ title: computed(() => (title.value ? title.value + ' · ViceTable' : '商品内容 · ViceTable')) })
</script>

<template>
  <main class="mlist sd">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '商城', to: '/shop' }, { label: '商品详情', to: `/shop/${id}` }, { label: '商品内容' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">商品内容</h1>
    </header>

    <p v-if="pending" class="mlist__state">正在取内容…</p>
    <p v-else-if="!html" class="mlist__state">这一单没有购后内容。</p>

    <section v-else class="sd__body" v-html="html" />
  </main>
</template>