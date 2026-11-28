<template>
  <section v-if="dailyRewards.length" class="si-card">
    <h2 class="si-card__title">每日签到奖励</h2>
    <ul class="si-daily">
      <li
        v-for="(item, i) in dailyRewards"
        :key="'d' + i"
        class="si-daily__item"
        :class="{ 'is-on': Number(item.day) === activeDay }"
      >
        <span class="si-daily__day">第{{ item.day }}天</span>
        <span class="si-daily__reward">{{ formatRewardList(item.rewards, assetsName) || '—' }}</span>
      </li>
    </ul>
  </section>

  <section v-if="continuousBonuses.length || totalBonuses.length" class="si-card">
    <h2 class="si-card__title">签到额外奖励</h2>
    <ul class="si-bonus">
      <li v-for="(item, i) in continuousBonuses" :key="'c' + i" class="si-bonus__row">
        <span class="si-bonus__left">
          <span class="si-bonus__name">连续签到 {{ item.requireDays }} 天</span>
          <span class="si-bonus__rewards">{{ formatRewardList(item.rewards, assetsName) }}</span>
        </span>
        <span class="si-bonus__tag" :class="bonusClass(item, continuousDays)">{{ bonusText(item, continuousDays) }}</span>
      </li>
      <li v-for="(item, i) in totalBonuses" :key="'t' + i" class="si-bonus__row">
        <span class="si-bonus__left">
          <span class="si-bonus__name">累计签到 {{ item.requireDays }} 天</span>
          <span class="si-bonus__rewards">{{ formatRewardList(item.rewards, assetsName) }}</span>
        </span>
        <span class="si-bonus__tag" :class="bonusClass(item, totalDays)">{{ bonusText(item, totalDays) }}</span>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import type { StarBonusReward, StarDailyReward } from '~/types/starpro'
import { formatRewardList } from '~/utils/taskReward'

/**
 * 签到奖励：每日档位横滑 + 连续/累计额外奖励。
 * 文案与状态照 App `pages/user/signin.vue:249-258`：已领取 / 已达成 / 还差 N 天。
 */
defineProps<{
  dailyRewards: StarDailyReward[]
  continuousBonuses: StarBonusReward[]
  totalBonuses: StarBonusReward[]
  continuousDays: number
  totalDays: number
  activeDay: number
  assetsName: string
}>()

function bonusText(item: StarBonusReward, days: number): string {
  if (item.claimed) return '已领取'
  if (days >= Number(item.requireDays || 0)) return '已达成'
  return `还差 ${Number(item.requireDays || 0) - days} 天`
}

function bonusClass(item: StarBonusReward, days: number): string {
  if (item.claimed) return 'is-done'
  if (days >= Number(item.requireDays || 0)) return 'is-ok'
  return ''
}
</script>
