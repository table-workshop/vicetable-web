<template>
  <main class="mlist">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" to="/me">← 我的</NuxtLink>
      <h1 class="mlist__title">VIP 特权</h1>
    </header>

    <section class="vip-user" aria-label="我的会员状态">
      <img v-if="avatar" class="vip-user__avatar" :src="avatar" alt="" />
      <span v-else class="vip-user__avatar vip-user__avatar--empty" aria-hidden="true">{{ initial }}</span>
      <div class="vip-user__info">
        <p class="vip-user__name">{{ name }}</p>
        <p class="vip-user__state">{{ stateText }}</p>
      </div>
      <p class="vip-user__mark" aria-hidden="true">VIP</p>
    </section>

    <p v-if="note" class="mlist__note" role="status">{{ note }}</p>

    <h2 class="mlist__subtitle">会员套餐</h2>
    <p v-if="!plans.length" class="mlist__state">暂无套餐</p>
    <div v-else class="vip-plans" role="group" aria-label="会员套餐">
      <button
        v-for="(plan, i) in plans"
        :key="plan.id || i"
        class="vip-plan"
        :class="{ 'is-on': i === current }"
        type="button"
        :aria-pressed="i === current"
        @click="current = i"
      >
        <span class="vip-plan__name">{{ plan.name }}</span>
        <span class="vip-plan__price">{{ plan.price }}<small>{{ currencyName }}</small></span>
        <span v-if="plan.intro" class="vip-plan__intro">{{ plan.intro }}</span>
        <span v-if="Number(plan.giftDay) > 0" class="vip-plan__gift">额外赠送{{ plan.giftDay }}天</span>
      </button>
    </div>

    <p v-if="plans.length && permanent" class="vip-buy vip-buy--static">无需开通 · 正在享受永久会员权益</p>
    <button
      v-else-if="plans.length && selected"
      class="vip-buy"
      type="button"
      :disabled="busy"
      @click="buy"
    >
      {{ busy ? '处理中…' : actionText }}
    </button>

    <h2 class="mlist__subtitle">会员权益</h2>
    <ul class="vip-adv">
      <li v-if="discountText && discountText !== '无折扣'" class="vip-adv__item">
        <p class="vip-adv__name">整站折扣</p>
        <p class="vip-adv__desc">整站购物{{ discountText }}</p>
      </li>
      <li v-for="item in advantages" :key="item.name" class="vip-adv__item">
        <p class="vip-adv__name">{{ item.name }}</p>
        <p class="vip-adv__desc">{{ item.desc }}</p>
      </li>
    </ul>

    <h2 class="mlist__subtitle">会员说明</h2>
    <div class="vip-note">
      <p v-if="vipText">{{ vipText }}</p>
      <p>以及享受以后更新的所有特权…</p>
    </div>
  </main>
</template>

<script setup lang="ts">
/**
 * VIP 中心。对齐 App `pages/user/buyvip.vue`：
 *  - 头部会员状态：永久会员（vip==1）/ 到期时间（vip 秒数）/ 未开通；
 *  - 套餐三列卡片，选中后开通/续费；永久会员显示「无需开通」；
 *  - 整站折扣 zktext 仅在有折扣时出现，其余五条权益固定；
 *  - 会员说明取 `SProMultiApp/info` 的 vipPrivilegeDescription（App 映射名 viptext）。
 *
 * 充值不在网页端（App 支付渠道页），资产不足时只提示去 App 充值。
 */
import { useVipCenter } from '~/composables/useVipCenter'
import { useAppInfo } from '~/composables/useAppInfo'
import { useFeedback } from '~/composables/useFeedback'
import { initialUpper } from '~/utils/text'
import { shanghaiDateTime } from '~/utils/time'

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
  const { year, month, day, hour, minute } = shanghaiDateTime(ts)
  return `会员到期时间：${year}-${month}-${day} ${hour}:${minute}`
})

const actionText = computed(() => {
  const plan = selected.value
  if (!plan) return ''
  return (isVip.value ? '立即续费' : '立即开通') + plan.name + '套餐'
})

/** App 的 fix 五条权益，顺序与文案逐字一致 */
const advantages = [
  { name: '专享内容', desc: '可查看VIP内容' },
  { name: '尊贵铭牌', desc: '会员尊贵标识' },
  { name: '昵称高亮', desc: '会员昵称高亮' },
  { name: '会员专区', desc: '解锁会员圈子' },
  { name: '更多特权', desc: '随着更新解锁更多' }
] as const

/**
 * App 用 v-html 渲染 viptext；后台字段说明是「支持简单 HTML/CSS」。
 * 站点公告条的先例是剥标签当纯文本，这里沿用，避免 admin 文案变成脚本入口。
 */
const vipText = computed(() => {
  const raw = String(app.value?.vipPrivilegeDescription ?? '')
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([，。：；！？、）】」』”’])/g, '$1')
    .replace(/([（【「『“‘])\s+/g, '$1')
    .trim()
})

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