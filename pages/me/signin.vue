<template>
  <MeSubpage
    title="签到"
    :lead="pageDescription || '每天来签到，积累连续天数，领取经验和社区资产奖励。'"
    icon="clock"
    tone="cyan"
    active="signin"
    :crumbs="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '签到' }]"
    :stats="stats"
  >
    <template #actions>
      <NuxtLink class="mp-btn mp-btn--quiet" to="/me/task">
        <AppIcon name="trophy" :size="16" />
        每日任务
      </NuxtLink>
    </template>

    <section class="mp-signin-hero">
      <span class="mp-signin-hero__glow" aria-hidden="true" />
      <div class="mp-signin-hero__copy">
        <p class="mp-signin-hero__kicker">{{ signedToday ? '今日已完成' : '今天还没有签到' }}</p>
        <h2>{{ signedToday ? '连续签到保持中' : '今天也来打个卡' }}</h2>
        <p>连续签到会累计额外奖励，断签会重新计算连续天数。</p>
        <div v-if="displayTodayRewards.length" class="mp-chips">
          <span v-for="(item, i) in displayTodayRewards" :key="'tp' + i" class="mp-chip">
            {{ formatRewardItem(item, assetsName) }}
          </span>
        </div>
        <p v-else-if="!signedToday && signinEnabled" class="mp-signin-hero__hint">今日奖励以签到档位为准。</p>
      </div>

      <div class="mp-signin-hero__days">
        <strong>{{ continuousDays }}</strong>
        <span>连续签到 / 天</span>
        <small>累计 {{ totalDays }} 天</small>
      </div>

      <button
        class="mp-btn mp-btn--primary mp-signin-hero__btn"
        type="button"
        :disabled="loading || signing || signedToday || !signinEnabled"
        @click="signin"
      >
        {{ signLabel }}
      </button>
    </section>

    <section class="mp-panel mp-level-panel">
      <div class="mp-panel__head">
        <div>
          <h2>等级进度</h2>
          <p>经验来自签到、任务和社区互动。</p>
        </div>
        <UserLevelBadge :level="level.level" />
      </div>
      <div class="mp-level-track" role="progressbar" :aria-valuenow="level.percent" aria-valuemin="0" aria-valuemax="100">
        <span :style="{ width: level.percent + '%' }" />
      </div>
      <div class="mp-level-meta">
        <span>经验 {{ experience }}</span>
        <span>{{ level.maxed ? '已满级' : `距下一级还差 ${level.remain} 经验` }}</span>
      </div>
    </section>

    <section v-if="pageDescription" class="mp-panel mp-signin-note">
      <h2>签到说明</h2>
      <p>{{ pageDescription }}</p>
    </section>

    <div class="mp-calendar-wrap">
      <SigninCalendar :month-label="monthLabel" :week-labels="weekLabels" :cells="cells" @change="changeMonth" />
    </div>

    <div class="mp-signin-rewards">
      <SigninRewards
        :daily-rewards="dailyRewards"
        :continuous-bonuses="continuousBonuses"
        :total-bonuses="totalBonuses"
        :continuous-days="continuousDays"
        :total-days="totalDays"
        :active-day="activeDay"
        :assets-name="assetsName"
      />
    </div>

    <p v-if="note" class="mp-note" role="status">{{ note }}</p>

    <div v-if="toastOpen" class="si-toast-mask" @click.self="toastOpen = false">
      <div class="si-toast mp-toast" role="dialog" aria-modal="true" aria-label="签到成功">
        <p class="si-toast__title">签到成功</p>
        <p v-for="(line, i) in toastLines" :key="'toast' + i" class="si-toast__line">{{ line }}</p>
        <button class="mp-btn mp-btn--primary" type="button" @click="toastOpen = false">好的</button>
      </div>
    </div>

    <template #aside>
      <section class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="info" :size="18" /></span>
        <h2>签到规则</h2>
        <p>每天只能签到一次，连续天数会在次日继续累计；额外奖励按连续和累计档位发放。</p>
        <NuxtLink class="mp-textlink" to="/me/task">顺便做任务 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
      <section class="mp-aside-card">
        <span class="mp-aside-card__icon"><AppIcon name="wallet" :size="18" /></span>
        <h2>奖励在哪里</h2>
        <p>签到奖励会进入账户资产，可在钱包明细里核对。</p>
        <NuxtLink class="mp-textlink" to="/me/wallet">查看钱包 <AppIcon name="chevron" :size="13" /></NuxtLink>
      </section>
    </template>
  </MeSubpage>
</template>

<script setup lang="ts">
import { formatRewardItem } from '~/utils/taskReward'

definePageMeta({ middleware: 'auth' })

const center = await useSigninCenter()
const {
  monthLabel,
  cells,
  weekLabels,
  changeMonth,
  experience,
  level,
  assetsName,
  signinEnabled,
  signedToday,
  continuousDays,
  totalDays,
  pageDescription,
  dailyRewards,
  continuousBonuses,
  totalBonuses,
  displayTodayRewards,
  activeDay,
  loading,
  signing,
  note,
  toastOpen,
  toastLines,
  signin
} = center

const signLabel = computed(() => {
  if (loading.value) return '取数中'
  if (signedToday.value) return '今日已签到'
  return signinEnabled.value ? '立即签到' : '未开启'
})

const stats = computed(() => [
  { label: '连续签到', value: continuousDays.value, unit: '天' },
  { label: '累计签到', value: totalDays.value, unit: '天' },
  { label: '当前等级', value: level.value.level },
])

useHead({ title: '签到 · ViceTable' })
</script>
