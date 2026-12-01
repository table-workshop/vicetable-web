<template>
  <section class="me-stats" aria-label="账号数据">
    <ul class="me-stats__list">
      <li v-for="stat in stats" :key="stat.key" class="me-stat" :class="`me-tone--${stat.tone}`">
        <NuxtLink v-if="logged && stat.to" class="me-stat__inner" :to="stat.to">
          <span class="me-stat__icon"><AppIcon :name="stat.icon" :size="17" /></span>
          <span class="me-stat__body">
            <span class="me-stat__code">{{ stat.code }}</span>
            <strong class="me-stat__value">{{ logged ? amount(stat.value) : '—' }}</strong>
            <span class="me-stat__label">{{ stat.label }}</span>
          </span>
        </NuxtLink>
        <div v-else class="me-stat__inner">
          <span class="me-stat__icon"><AppIcon :name="stat.icon" :size="17" /></span>
          <span class="me-stat__body">
            <span class="me-stat__code">{{ stat.code }}</span>
            <strong class="me-stat__value">{{ logged ? amount(stat.value) : '—' }}</strong>
            <span class="me-stat__label">{{ stat.label }}</span>
          </span>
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
