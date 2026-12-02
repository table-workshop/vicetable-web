<script setup lang="ts">
/**
 * 确认订单 —— App `pages/shop/orderpay.vue` 的网页版。
 * 这里只做确认与扣款，商品介绍留在详情页；下单成功回我的订单。
 */
import { useShopOrder } from '~/composables/useShopOrder'
import { useAppInfo } from '~/composables/useAppInfo'

const route = useRoute()
const id = Number(route.params.id)
definePageMeta({ middleware: 'auth', key: route => route.path })
if (!Number.isFinite(id) || id <= 0) {
  throw createError({ statusCode: 404, statusMessage: '商品不存在' })
}

const { currencyName } = useAppInfo()
const { shop, assets, price, vipPrice, pending, busy, note, buy } = await useShopOrder(id)
if (!shop.value) {
  throw createError({ statusCode: 404, statusMessage: '商品不存在' })
}

const source = shopSource(route.query.from)
const crumbs = computed(() => [
  ...shopTrail(source),
  { label: shop.value?.title || '商品详情', to: shopPath(id, '', source) },
  { label: '确认订单' },
])

useHead({ title: '确认订单 · ViceTable' })
</script>

<template>
  <main class="mlist sd">
    <PageCrumb :items="crumbs" />
    <header class="mlist__head">
      <h1 class="mlist__title">确认订单</h1>
    </header>

    <p v-if="pending" class="mlist__state">正在取订单…</p>

    <template v-else-if="shop">
      <section class="so__goods">
        <img v-if="shop.imgurl" class="so__thumb" :src="shop.imgurl" :alt="shop.title || '商品封面'">
        <h2 class="so__title">{{ shop.title || '未命名商品' }}</h2>
      </section>

      <dl class="so__rows">
        <div class="so__row">
          <dt>商品价格</dt>
          <dd>
            <template v-if="vipPrice">
              <s class="sd__old">原价 {{ price }}</s>
              <span class="sd__vip">VIP特权</span>
            </template>
            <strong class="so__num">{{ vipPrice || price }}</strong> {{ currencyName }}
          </dd>
        </div>
        <div class="so__row">
          <dt>剩余数量</dt>
          <dd><strong class="so__num">{{ shop.num ?? 0 }}</strong></dd>
        </div>
        <div class="so__row">
          <dt>我的钱包</dt>
          <dd><strong class="so__num">{{ assets }}</strong> {{ currencyName }}</dd>
        </div>
      </dl>

      <p v-if="note" class="so__note">{{ note }}</p>

      <div class="sd__acts">
        <button class="mlist__actbtn sd__buy" type="button" :disabled="busy" @click="buy">
          {{ busy ? '处理中' : '确认购买' }}
        </button>
      </div>
    </template>
  </main>
</template>