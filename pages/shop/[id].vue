<script setup lang="ts">
/**
 * 商品详情 —— App `pages/shop/shopinfo.vue` 的网页版。
 * App 只有「咨询卖家 / 立即购买」两个动作：立即购买进确认订单页，不在详情页直接扣款。
 */
import { useShopDetail } from '~/composables/useShopDetail'
import { useAppInfo } from '~/composables/useAppInfo'
import { levelOf, localOf } from '~/utils/formatApp'
import { initialUpper } from '~/utils/text'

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

const { open: openPreview } = useImagePreview()
function previewCover() {
  const src = shop.value?.imgurl
  if (src) openPreview([{ src, alt: shop.value?.title || '商品封面' }])
}

/** 自己的商品：App `shopItem.vue` 在卡片上给「编辑」，详情页换成卖家自己的两组动作 */
const mine = computed(() => Number(auth.user?.uid || 0) === Number(shop.value?.uid || 0))

/** 从我的订单、售出订单或我的店铺进来时，面包屑保留原父级。 */
const crumbs = computed(() => [
  ...shopTrail(source),
  { label: shop.value?.title || '商品详情' },
])
const editSource = computed(() => (source === 'me-shop' ? 'me-shop' : 'shop'))

const sellerUid = computed(() => Number(shop.value?.uid || 0))
const sellerHref = computed(() => `/user/${sellerUid.value || 0}?from=shop`)
const sellerInitial = computed(() => initialUpper(seller.value?.name || sellerName.value))
const sellerLevel = computed(() => levelOf(Number(seller.value?.experience || 0)))
const sellerVip = computed(() => Number(seller.value?.isvip || 0))
const sellerLocal = computed(() => localOf(seller.value?.local) || String(seller.value?.local || '').trim())
const sellerVerifiedReal = computed(() => Number(seller.value?.smrz || 0) > 0)
const sellerIntro = computed(() => String(seller.value?.introduce || '').trim())
const badges = useUserBadges()
const sellerVerified = computed(() => Number(seller.value?.lvrz || 0) > 0 || Number(badges.info(sellerUid.value)?.lvrz || 0) > 0)
const sellerVerifiedName = computed(() => seller.value?.lvrzName || badges.info(sellerUid.value)?.lvrzName || '')
onMounted(() => {
  if (sellerUid.value) void badges.ensure([sellerUid.value])
})

const stock = computed(() => Math.max(0, Number(shop.value?.num || 0)))
const sold = computed(() => Math.max(0, Number(shop.value?.sellNum || 0)))
const soldOut = computed(() => stock.value <= 0)
const typeLabel = computed(() => (Number(shop.value?.type || 0) === 1 ? '实体商品' : '虚拟商品'))
const vipSaving = computed(() => (vipPrice.value ? Math.max(0, price.value - vipPrice.value) : 0))

useHead({ title: computed(() => (shop.value?.title ? shop.value.title + ' · ViceTable' : '商品详情 · ViceTable')) })
</script>

<template>
  <main class="mlist sd sdp">
    <PageCrumb :items="crumbs" />

    <header class="mlist__head sdp__head">
      <div class="sdp__heading">
        <h1 class="mlist__title">商品详情</h1>
        <p class="sdp__headsub">查看商品信息、卖家资料与购买方式。</p>
      </div>
    </header>

    <p v-if="pending" class="mlist__state">正在取商品…</p>

    <div v-else-if="shop" class="sdp__layout">
      <div class="sdp__main">
        <figure class="sdp__media" :class="{ 'is-empty': !shop.imgurl }">
          <img v-if="shop.imgurl" :src="shop.imgurl" :alt="shop.title || '商品封面'" class="sdp__previewable" @click="previewCover">
          <div v-else class="sdp__media-empty">
            <AppIcon name="image" :size="46" />
            <strong>暂无商品图片</strong>
            <span>卖家还没有上传商品封面</span>
          </div>
        </figure>

        <section class="sdp__card sdp__desc">
          <header class="sdp__section-head">
            <h2>商品介绍</h2>
          </header>
          <PostRichBody v-if="html" class="pd__body sdp__rich" :html="html" />
          <p v-else class="sdp__empty">卖家还没有填写商品介绍。</p>
        </section>

        <section v-if="sellerUid" class="sdp__card sdp__seller">
          <div class="sdp__sellerhead">
            <NuxtLink class="sdp__sellerlink" :to="sellerHref">
              <span class="sdp__ava">
                <img v-if="seller?.avatar" :src="seller.avatar" :alt="sellerName">
                <span v-else class="sdp__ava-t">{{ sellerInitial }}</span>
                <UserVerifyBadge v-if="sellerVerified" :verified-name="sellerVerifiedName" />
              </span>
              <span class="sdp__sellername">
                <span class="sdp__sellerlabel">卖家</span>
                <strong>{{ sellerName }}</strong>
                <UserBadges :level="sellerLevel" :vip="sellerVip" />
              </span>
            </NuxtLink>
            <NuxtLink class="sdp__ghost" :to="sellerHref">
              查看主页 <AppIcon name="chevron" :size="14" />
            </NuxtLink>
          </div>
          <div class="sdp__sellerinfo">
            <p class="sdp__sellerbio">{{ sellerIntro || '卖家还没有填写简介。' }}</p>
            <p class="sdp__sellermeta">
              <span>UID：{{ sellerUid }}</span>
              <span v-if="sellerLocal">{{ sellerLocal }}</span>
              <span v-if="sellerVerifiedReal" class="sdp__realname">
                <AppIcon name="shield" :size="12" /> 已实名
              </span>
            </p>
          </div>
        </section>
      </div>

      <aside class="sdp__aside">
        <section class="sdp__buybox">
          <div class="sdp__tags">
            <span class="sdp__tag">{{ typeLabel }}</span>
            <span v-if="vipPrice" class="sdp__tag sdp__tag--vip">VIP 专享价</span>
          </div>

          <h2 class="sdp__product">{{ shop.title || '未命名商品' }}</h2>

          <div class="sdp__pricebox">
            <strong class="sdp__amount">{{ vipPrice || price }}</strong>
            <span class="sdp__cur">{{ currencyName }}</span>
            <s v-if="vipPrice" class="sdp__oldprice">{{ price }}</s>
          </div>
          <p v-if="vipPrice" class="sdp__saving">已为你省下 {{ currencyName }} {{ vipSaving }}</p>
          <p v-else class="sdp__pricenote">当前价格，以下单时结算为准。</p>

          <dl class="sdp__facts">
            <div>
              <dt>已售</dt>
              <dd>{{ sold }}</dd>
            </div>
            <div>
              <dt>库存</dt>
              <dd :class="{ 'is-out': soldOut }">{{ stock }}</dd>
            </div>
          </dl>

          <div v-if="mine" class="sdp__cta">
            <NuxtLink class="sdp__btn sdp__btn--buy" :to="`/shop/compose?id=${id}&from=${editSource}`">
              <AppIcon name="edit" :size="16" />
              编辑商品
            </NuxtLink>
            <NuxtLink class="sdp__btn sdp__btn--quiet" to="/me/sellorders">
              <AppIcon name="bag" :size="16" />
              卖出订单
            </NuxtLink>
          </div>
          <div v-else class="sdp__cta">
            <NuxtLink v-if="!soldOut" class="sdp__btn sdp__btn--buy" :to="shopPath(id, '/order', source)">
              <AppIcon name="bag" :size="16" />
              立即购买
            </NuxtLink>
            <span v-else class="sdp__btn sdp__btn--disabled">库存不足</span>
            <button class="sdp__btn sdp__btn--quiet" type="button" :disabled="opener.busy.value" @click="contact">
              <AppIcon name="message" :size="16" />
              {{ opener.busy.value ? '正在打开…' : '咨询卖家' }}
            </button>
          </div>
          <p v-if="opener.note.value" class="sdp__note">{{ opener.note.value }}</p>

          <ul class="sdp__trust">
            <li><AppIcon name="shield" :size="15" /> 订单全程留痕，可在个人中心查看</li>
            <li><AppIcon name="check" :size="15" /> 下单前可与卖家确认交付方式</li>
          </ul>
        </section>

        <section class="sdp__sidecard">
          <h3>商品信息</h3>
          <dl class="sdp__meta">
            <div><dt>商品编号</dt><dd>#{{ shop.id || id }}</dd></div>
            <div><dt>商品类型</dt><dd>{{ typeLabel }}</dd></div>
            <div>
              <dt>卖家</dt>
              <dd><NuxtLink :to="sellerHref">{{ sellerName }}</NuxtLink></dd>
            </div>
          </dl>
          <NuxtLink v-if="!mine" class="sdp__report" :to="`/report?from=${encodeURIComponent(route.fullPath)}`">
            <AppIcon name="flag" :size="14" />
            举报商品
          </NuxtLink>
        </section>
      </aside>
    </div>
  </main>
</template>
