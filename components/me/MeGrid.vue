<template>
  <section class="mc-panel mc-quick">
    <header class="mc-panel__head">
      <div>
        <p class="mc-panel__eyebrow">SHORTCUTS</p>
        <h2 class="mc-panel__title">快捷入口</h2>
      </div>
      <span class="mc-panel__count">{{ entries.length }} 项</span>
    </header>

    <ul class="mc-quick__grid">
      <li v-for="(entry, i) in entries" :key="entry.key" class="mc-quick__cell">
        <NuxtLink class="mc-quick__link" :class="`mc-tone--${tone(i)}`" :to="entry.to">
          <span class="mc-quick__icon"><AppIcon :name="entry.icon" :size="19" /></span>
          <span class="mc-quick__copy">
            <strong class="mc-quick__label">{{ entry.label }}</strong>
            <small class="mc-quick__desc">{{ copyOf(entry.key) }}</small>
          </span>
          <AppIcon class="mc-quick__arrow" name="chevron" :size="14" />
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import type { MeEntry } from '~/composables/useMeCenter'

/** 每个入口都对应真实页面。 */
defineProps<{ entries: MeEntry[] }>()

const tones = ['pink', 'cyan', 'violet', 'gold'] as const
const tone = (i: number) => tones[i % tones.length]

const descriptions: Record<string, string> = {
  post: '发布、编辑与管理主题',
  feed: '关注的人最近在聊什么',
  follow: '关注列表与圈子动态',
  mark: '收藏的主题和回复',
  moment: '发布过的动态与图片',
  invite: '邀请链接、奖励与记录',
  order: '购买记录与订单进度',
  shop: '上架商品与卖出订单',
  blue: '申请蓝V身份与认证',
  task: '签到、任务与每日奖励'
}
const copyOf = (key: string) => descriptions[key] || '进入功能页'
</script>
