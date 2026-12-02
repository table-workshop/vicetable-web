<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '我的店铺', to: '/me/shop' }, { label: '售出的订单' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">售出的订单</h1>
    </header>

    <p v-if="loading && !loaded" class="mlist__state">正在取订单…</p>
    <p v-else-if="note" class="mlist__state">{{ note }}</p>
    <p v-else-if="loaded && !items.length" class="mlist__state">暂时没有数据</p>

    <ul v-else class="mlist__rows">
      <li v-for="row in items" :key="row.id" class="mlist__row order">
        <div class="order__top">
          <span class="order__id">订单 ID：{{ row.id }} · {{ stampMinute(row.created) }}</span>
          <span v-if="typeName(row.shopInfo?.type)" class="order__type">{{ typeName(row.shopInfo?.type) }}</span>
        </div>
        <div class="order__body">
          <NuxtLink
            v-if="row.shopInfo && Number(row.shopInfo.type) !== 4"
            class="order__title"
            :to="`/shop/${row.shopInfo.id}?from=me-sellorders`"
          >
            {{ row.shopInfo.title || '未命名商品' }}
          </NuxtLink>
          <span v-else-if="row.shopInfo" class="order__title">帖子付费内容</span>
          <span v-else class="order__title">[该商品已失效]</span>
          <span class="order__price">{{ row.shopInfo?.price ?? '—' }} {{ currencyName }}</span>
        </div>
        <div v-if="row.shopInfo" class="order__acts">
          <NuxtLink v-if="row.uid" class="mlist__actbtn" :to="`/user/${row.uid}?from=me-sellorders`">联系用户</NuxtLink>
          <button class="mlist__actbtn" type="button" @click="openEmail(row.userEmail)">查看邮箱</button>
          <button class="mlist__actbtn" type="button" @click="openAddress(row.address)">用户收货地址</button>
        </div>
      </li>
    </ul>

    <p v-if="copyNote" class="mlist__note">{{ copyNote }}</p>

    <button
      v-if="items.length && !done"
      class="mlist__more"
      type="button"
      :disabled="loading"
      @click="more"
    >
      {{ moreLabel }}
    </button>

    <div v-if="email" class="modal" role="dialog" aria-modal="true" aria-label="用户联系信息">
      <div class="modal__card">
        <h2 class="modal__title">用户联系信息</h2>
        <p class="modal__text">
          用户邮箱：<button class="modal__copy" type="button" @click="copy(email)">{{ email }}</button>
        </p>
        <button class="pill pill--fill nowrap" type="button" @click="email = ''">知道了</button>
      </div>
    </div>

    <div v-if="address" class="modal" role="dialog" aria-modal="true" aria-label="收货人信息">
      <div class="modal__card">
        <h2 class="modal__title">收货人信息</h2>
        <p class="modal__text">姓名：{{ address.name }}</p>
        <p class="modal__text">手机号：{{ address.phone }}</p>
        <p class="modal__text">地址：{{ address.addr }}</p>
        <p class="modal__warn">请尽快安排发货！</p>
        <button class="pill pill--fill nowrap" type="button" @click="address = null">知道了</button>
      </div>
    </div>
  </main>
</template>

<script setup lang="ts">
/**
 * 售出的订单 —— App `pages/user/sellorder.vue`。
 * 行内：订单 ID + 秒级时间、商品类型徽标、标题（`type==4` 是帖子付费内容，没有商品详情）、
 * 成交价、联系买家、查看买家邮箱（可复制）、买家收货地址（`姓名|手机号|地址`）。
 * 入口在「我的店铺」。
 */
import { useSellOrders } from '~/composables/useSellOrders'
import { useAppInfo } from '~/composables/useAppInfo'
import { copyText } from '~/utils/clipboard'

definePageMeta({ middleware: 'auth' })

const { items, loading, loaded, done, note, more, reload, typeName } = useSellOrders()
const { currencyName } = useAppInfo()

await reload()
useHead({ title: '售出的订单 · ViceTable' })


/** 分页按钮文案：动的是这一个词，别在模板里塞三元 */
const moreLabel = computed(() => (loading.value ? '加载中…' : '加载更多'))

const email = ref('')
const copyNote = ref('')
const address = ref<{ name: string; phone: string; addr: string } | null>(null)

function openEmail(value?: string) {
  email.value = String(value || '')
  copyNote.value = ''
}

/** App `addressInfo`：`text.split("|")` → 姓名 / 手机号 / 地址，缺项不编造 */
function openAddress(raw?: string) {
  const parts = String(raw || '').split('|')
  address.value = {
    name: parts[0] || '未填',
    phone: parts[1] || '未填',
    addr: parts[2] || '未填'
  }
}

async function copy(text: string) {
  copyNote.value = (await copyText(text)) ? '邮箱已复制' : '复制失败了，长按手动选吧'
}
</script>