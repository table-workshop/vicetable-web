<!--
  签到奖励 —— 对齐 App `pages/user/signin.vue:92-131`：
  每日档位（第 N 天给什么，当前档位高亮）+ 连续/累计额外奖励（还差 N 天 / 已达成 / 已领取）。
-->
<template>
  <template v-if="dailyRewards.length || continuousBonuses.length || totalBonuses.length">
    <section v-if="dailyRewards.length" class="si-card">
      <h2 class="si-card__title">每日签到奖励</h2>
      <ul class="si-daily">
        <li
          v-for="(d, i) in dailyRewards"
          :key="'d' + i"
          class="si-daily__item"
          :class="{ 'is-on': d.day === activeDay }"
        >
          <span class="si-daily__day">第{{ d.day }}天</span>
          <span class="si-daily__reward">{{ formatRewardList(d.rewards, assetsName) || '—' }}</span>
        </li>
      </ul>
    </section>

    <section v-if="continuousBonuses.length || totalBonuses.length" class="si-card">
      <h2 class="si-card__title">签到额外奖励</h2>
      <ul class="si-bonus">
        <li v-for="(b, i) in continuousBonuses" :key="'cb' + i" class="si-bonus__row">
          <span class="si-bonus__left">
            <span class="si-bonus__name">连续签到 {{ b.requireDays }} 天</span>
            <span class="si-bonus__rewards">{{ formatRewardList(b.rewards, assetsName) }}</span>
          </span>
          <span class="si-bonus__tag" :class="tagClass(b, continuousDays)">{{ tagText(b, continuousDays) }}</span>
        </li>
        <li v-for="(b, i) in totalBonuses" :key="'tb' + i" class="si-bonus__row">
          <span class="si-bonus__left">
            <span class="si-bonus__name">累计签到 {{ b.requireDays }} 天</span>
            <span class="si-bonus__rewards">{{ formatRewardList(b.rewards, assetsName) }}</span>
          </span>
          <span class="si-bonus__tag" :class="tagClass(b, totalDays)">{{ tagText(b, totalDays) }}</span>
        </li>
      </ul>
    </section>
  </template>
</template>

<script setup lang="ts">
import type { StarBonusReward, StarDailyReward } from '~/types/starpro'
import { formatRewardList } from '~/utils/taskReward'

defineProps<{
  dailyRewards: StarDailyReward[]
  continuousBonuses: StarBonusReward[]
  totalBonuses: StarBonusReward[]
  continuousDays: number
  totalDays: number
  activeDay: number
  assetsName: string
}>()

/** App `bonusTagText`（signin.vue:249-253）：已领取 → 已达成 → 还差 N 天 */
function tagText(bonus: StarBonusReward, days: number): string {
  if (bonus.claimed) return '已领取'
  if (days >= bonus.requireDays) return '已达成'
  return '还差 ' + (bonus.requireDays - days) + ' 天'
}

/** App `bonusTagClass`（signin.vue:254-258），class 名换成网页的 `is-*` 写法 */
function tagClass(bonus: StarBonusReward, days: number): string {
  if (bonus.claimed) return 'is-done'
  if (days >= bonus.requireDays) return 'is-ok'
  return ''
}
</script>