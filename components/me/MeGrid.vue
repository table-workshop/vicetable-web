<template>
  <section class="me-grid-wrap">
    <h2 class="me-h">常用入口</h2>
    <ul class="me-grid">
      <li v-for="(entry, i) in entries" :key="entry.key" class="me-grid__cell">
        <NuxtLink v-if="entry.to" class="me-grid__link" :to="entry.to">
          <span class="me-grid__idx">{{ idx(i) }}</span>
          <span class="me-grid__label">{{ entry.label }}</span>
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import type { MeEntry } from '~/composables/useMeCenter'

/** 每个入口都对应真实页面。 */
defineProps<{ entries: MeEntry[] }>()

const idx = (i: number) => String(i + 1).padStart(2, '0')
</script>
