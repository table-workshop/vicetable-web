<template>
  <MeSubpage
    title="VIP 特权"
    lead="选择适合你的会员套餐，解锁专享内容、铭牌和整站购物折扣。"
    icon="crown"
    tone="gold"
    active="buyvip"
    :crumbs="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: 'VIP 特权' }]"
    :stats="stats"
  >
    <section class="mp-panel mp-vip-user">
      <div class="mp-vip-user__face">
        <img v-if="avatar" :src="avatar" alt="" />
        <span v-else>{{ initial }}</span>
      </div>
      <div class="mp-vip-user__copy">
        <p class="mp-vip-user__name">
          {{ name }}
          <img v-if="isVip" class="mp-vip-user__badge" src="/app/badges/vip03.png" alt="V会员" />
        </p>
        <p class="mp-vip-user__state">{{ stateText }}</p>
      </div>
      <span class="mp-vip-user__tag" :class="{ 'is-on': isVip }">{{ permanent ? '永久会员' : isVip ? '会员生效中' : '普通用户' }}</span>
    </section>

    <p v-if="note" class="mp-note" role="status">{{ note }}</p>

    <MeEmpty v-if="!plans.length" icon="crown" title="暂无会员套餐" lead="站点还没有配置可购买的套餐，稍后再来看看。" />

    <template v-else>
      <section class="mp-panel">
        <div class="mp-panel__head">
          <div>
            <h2>选择套餐</h2>
            <p>开通后立即生效，续费会顺延当前有效期。</p>
          </div>
          <span class="mp-panel__meta">{{ plans.length }} 个套餐</span>
        </div>

        <div class="mp-vip-plans" role="group" aria-label="会员套餐">
          <button
            v-for="(plan, i) in plans"
            :key="plan.id || i"
            class="mp-vip-plan"
            :class="{ 'is-on': i === current }"
            type="button"
            :aria-pressed="i === current"
            @click="current = i"
          >
            <span class="mp-vip-plan__name">{{ plan.name }}</span>
            <span class="mp-vip-plan__price">{{ plan.price }}<small>{{ currencyName }}</small></span>
            <span v-if="plan.intro" class="mp-vip-plan__intro">{{ plan.intro }}</span>
            <span v-if="Number(plan.giftDay) > 0" class="mp-vip-plan__gift">额外赠送 {{ plan.giftDay }} 天</span>
            <span class="mp-vip-plan__check" aria-hidden="true"><AppIcon name="check" :size="14" /></span>
          </button>
        </div>

        <div v-if="permanent" class="mp-vip-buy is-static">
          <AppIcon name="crown" :size="18" />
          无需开通 · 正在享受永久会员权益
        </div>
        <button
          v-else-if="selected"
          class="mp-btn mp-btn--primary mp-vip-buy"
          type="button"
          :disabled="busy"
          @click="buy"
        >
          <AppIcon name="crown" :size="18" />
          {{ busy ? '处理中…' : actionText }}
        </button>
      </section>

      <section class="mp-panel">
        <div class="mp-panel__head">
          <div>
            <h2>会员权益</h2>
            <p>开通会员后，以下权益会立即生效。</p>
          </div>
        </div>

        <ul class="mp-benefits">
          <li v-if="discountText && discountText !== '无折扣'" class="mp-benefit">
            <span class="mp-benefit__icon"><AppIcon name="bag" :size="18" /></span>
            <div>
              <p class="mp-benefit__title">整站折扣</p>
              <p class="mp-benefit__desc">整站购物{{ discountText }}</p>
            </div>
          </li>
          <li v-for="item in advantages" :key="item.name" class="mp-benefit">
            <span class="mp-benefit__icon"><AppIcon name="crown" :size="18" /></span>
            <div>
              <p class="mp-benefit__title">{{ item.name }}</p>
              <p class="mp-benefit__desc">{{ item.desc }}</p>
            </div>
          </li>
        </ul>
      </section>

      <section v-if="vipText" class="mp-panel mp-vip-note">
        <h2>会员说明</h2>
        <p>{{ vipText }}</p>
        <p>以及享受以后更新的所有特权…</p>
      </section>
    </template>

    <template #aside>
      <section class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="crown" :size="18" /></span>
        <h2>会员能做什么</h2>
        <p>专享内容、尊贵铭牌、昵称高亮、会员专区和整站折扣，都会跟随会员状态生效。</p>
        <NuxtLink class="mp-textlink" to="/me">回到个人中心 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
      <section class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="wallet" :size="18" /></span>
        <h2>资产不足？</h2>
        <p>网页端暂不支持充值，请在 App 内充值后再回来开通。</p>
        <NuxtLink class="mp-textlink" to="/me/wallet">查看钱包 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
    </template>
  </MeSubpage>
</template>

<script setup lang="ts">
import { useVipCenter } from '~/composables/useVipCenter'
import { useAppInfo } from '~/composables/useAppInfo'
import { useFeedback } from '~/composables/useFeedback'
import { initialUpper } from '~/utils/text'
import { shanghaiFull } from '~/utils/time'

definePageMeta({ middleware: 'auth' })

const auth = useAuth()
const { currencyName, app } = useAppInfo()
const { plans, discountText } = await useVipCenter()

const current = ref(0)
const selected = computed(() => plans.value[current.value] ?? plans.value[0] ?? null)

const user = computed(() => auth.user)
const permanent = computed(() => Number(user.value?.vip ?? 0) === 1)
const isVip = computed(() => Number(user.value?.isvip ?? 0) === 1)
const name = computed(() => user.value?.screenName || user.value?.name || '')
const avatar = computed(() => user.value?.avatar || '')
const initial = computed(() => initialUpper(name.value, '?'))

const stateText = computed(() => {
  if (!isVip.value) return '您还未开通会员'
  if (permanent.value) return '您已开通永久会员'
  const ts = Number(user.value?.vip ?? 0)
  return `会员到期时间：${shanghaiFull(ts)}`
})

const actionText = computed(() => {
  const plan = selected.value
  if (!plan) return ''
  return (isVip.value ? '立即续费' : '立即开通') + plan.name + '套餐'
})

const advantages = [
  { name: '专享内容', desc: '可查看VIP内容' },
  { name: '尊贵铭牌', desc: '会员尊贵标识' },
  { name: '昵称高亮', desc: '会员昵称高亮' },
  { name: '会员专区', desc: '解锁会员圈子' },
  { name: '更多特权', desc: '随着更新解锁更多' }
] as const

const vipText = computed(() => {
  const raw = String(app.value?.vipPrivilegeDescription ?? '')
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([，。：；！？、）】」』”’])/g, '$1')
    .replace(/([（【「『“‘])\s+/g, '$1')
    .trim()
})

const stats = computed(() => [
  { label: '当前身份', value: permanent.value ? '永久会员' : isVip.value ? '会员' : '普通用户' },
  { label: '套餐数量', value: plans.value.length, unit: '个' },
  { label: '购物折扣', value: discountText.value || '—' },
])

const bff = useBff()
const { busy, note, run } = useFeedback()

async function buy() {
  const plan = selected.value
  if (!plan?.id) {
    note.value = '套餐信息还没取到，稍后再试'
    return
  }
  await run(async () => {
    const res = await bff.get<{ code: number; msg?: string }>('/SProShop/buyVIPpackage', { id: plan.id })
    if (!res) {
      note.value = '网络开小差了，请重试'
      return
    }
    const msg = String(res.msg || '')
    if (res.code === 1) {
      await auth.refresh()
      await navigateTo('/me')
      return
    }
    note.value = msg.includes('资产不足') ? '当前资产不足，请在 App 内充值后再试' : msg || '开通失败'
  }, `确定要购买「${plan.name}」套餐吗？`)
}

useHead({ title: 'VIP 特权 · ViceTable' })
</script>
