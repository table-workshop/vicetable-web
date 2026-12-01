<template>
  <main class="mlist signin">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '签到' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">签到</h1>
      <NuxtLink class="mlist__act" to="/me/task">任务</NuxtLink>
    </header>

    <section class="si-card si-level" aria-label="等级进度">
      <div class="si-level__row">
        <UserLevelBadge class="si-level__lv" :level="level.level" />
        <span class="si-level__exp">经验 {{ experience }}</span>
      </div>
      <div class="si-level__bar" role="progressbar" :aria-valuenow="level.percent" aria-valuemin="0" aria-valuemax="100">
        <span class="si-level__fill" :style="{ width: level.percent + '%' }" />
      </div>
      <p class="si-level__tip">{{ level.maxed ? '已满级' : `距下一级还差 ${level.remain} 经验` }}</p>
    </section>

    <section v-if="pageDescription" class="si-card">
      <h2 class="si-card__title">签到说明</h2>
      <p class="si-desc">{{ pageDescription }}</p>
    </section>

    <section class="si-card si-today">
      <div class="si-today__head">
        <div>
          <h2 class="si-today__title">{{ signedToday ? '今日已签到' : '今日签到' }}</h2>
          <p class="si-today__sub">连续 {{ continuousDays }} 天 · 累计 {{ totalDays }} 天</p>
        </div>
        <button
          class="si-btn"
          type="button"
          :disabled="loading || signing || signedToday || !signinEnabled"
          @click="signin"
        >
          {{ signLabel }}
        </button>
      </div>
      <p v-if="displayTodayRewards.length" class="si-chips">
        <span v-for="(item, i) in displayTodayRewards" :key="'tp' + i" class="si-chip">
          {{ formatRewardItem(item, assetsName) }}
        </span>
      </p>
      <p v-else-if="!signedToday && signinEnabled" class="si-today__hint">今日签到奖励以档位为准</p>
    </section>

    <SigninCalendar :month-label="monthLabel" :week-labels="weekLabels" :cells="cells" @change="changeMonth" />

    <SigninRewards
      :daily-rewards="dailyRewards"
      :continuous-bonuses="continuousBonuses"
      :total-bonuses="totalBonuses"
      :continuous-days="continuousDays"
      :total-days="totalDays"
      :active-day="activeDay"
      :assets-name="assetsName"
    />

    <p v-if="note" class="mlist__note" role="status">{{ note }}</p>

    <div v-if="toastOpen" class="si-toast-mask" @click.self="toastOpen = false">
      <div class="si-toast" role="dialog" aria-modal="true" aria-label="签到成功">
        <p class="si-toast__title">签到成功</p>
        <p v-for="(line, i) in toastLines" :key="'toast' + i" class="si-toast__line">{{ line }}</p>
        <button class="si-btn" type="button" @click="toastOpen = false">好的</button>
      </div>
    </div>
  </main>
</template>

<script setup lang="ts">
/**
 * 签到中心 —— 对齐 App `StarAPP源码/ViceTable/pages/user/signin.vue`：
 * 等级进度、签到说明、今日签到、月历、每日档位、连续/累计额外奖励、成功轻弹层。
 */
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
  if (signedToday.value) return '已签到'
  return signinEnabled.value ? '立即签到' : '未开启'
})

useHead({ title: '签到 · ViceTable' })
</script>
