<template>
  <section class="me-grid-wrap">
    <h2 class="me-h">常用入口</h2>
    <ul class="me-grid">
      <li v-for="(entry, i) in entries" :key="entry.key" class="me-grid__cell">
        <NuxtLink v-if="entry.to" class="me-grid__link" :to="entry.to">
          <span class="me-grid__idx">{{ idx(i) }}</span>
          <span class="me-grid__label">{{ entry.label }}</span>
        </NuxtLink>
        <span v-else class="me-grid__link is-soon">
          <span class="me-grid__idx">{{ idx(i) }}</span>
          <span class="me-grid__label">{{ entry.label }}</span>
          <span class="me-grid__soon">待开放</span>
        </span>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import type { MeEntry } from '~/composables/useMeCenter'

/** 宫格里只有站点已有页面的条目是真链接，其余按用户要求先占位 */
defineProps<{ entries: MeEntry[] }>()

const idx = (i: number) => String(i + 1).padStart(2, '0')
</script>
