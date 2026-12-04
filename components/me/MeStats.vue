<template>
  <section class="mc-stats" aria-label="账号数据">
    <header class="mc-stats__head">
      <span class="mc-stats__eyebrow">ACCOUNT SNAPSHOT</span>
      <span class="mc-stats__live"><i aria-hidden="true" />实时数据</span>
    </header>

    <ul class="mc-stats__list">
      <li v-for="stat in stats" :key="stat.key" class="mc-stat" :class="`mc-tone--${stat.tone}`">
        <NuxtLink v-if="logged && stat.to" class="mc-stat__inner" :to="stat.to">
          <span class="mc-stat__icon"><AppIcon :name="stat.icon" :size="16" /></span>
          <span class="mc-stat__value">{{ logged ? amount(stat.value) : '—' }}</span>
          <span class="mc-stat__label">{{ stat.label }}</span>
          <AppIcon class="mc-stat__go" name="chevron" :size="12" />
        </NuxtLink>
        <div v-else class="mc-stat__inner">
          <span class="mc-stat__icon"><AppIcon :name="stat.icon" :size="16" /></span>
          <span class="mc-stat__value">{{ logged ? amount(stat.value) : '—' }}</span>
          <span class="mc-stat__label">{{ stat.label }}</span>
        </div>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import type { MeStat } from '~/composables/useMeCenter'

defineProps<{ stats: MeStat[]; logged: boolean }>()

const number = new Intl.NumberFormat('zh-CN')
const amount = (value: number) => number.format(Number(value || 0))
</script>
