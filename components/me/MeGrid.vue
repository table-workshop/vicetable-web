<template>
  <section class="me-panel me-card">
    <header class="me-panel__head">
      <div>
        <p class="me-kicker"><span class="me-kicker__dot" aria-hidden="true" />QUICK ACCESS</p>
        <h2 class="me-panel__title">常用入口</h2>
      </div>
      <span class="me-panel__count">{{ entries.length }} 项</span>
    </header>

    <ul class="me-grid">
      <li v-for="(entry, i) in entries" :key="entry.key" class="me-grid__cell">
        <NuxtLink class="me-grid__link" :class="`me-tone--${tone(i)}`" :to="entry.to">
          <span class="me-grid__icon"><AppIcon :name="entry.icon" :size="18" /></span>
          <span class="me-grid__label">{{ entry.label }}</span>
          <AppIcon class="me-grid__arrow" name="chevron" :size="14" />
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
</script>
