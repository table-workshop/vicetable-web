<template>
  <main class="mp-page">
    <div class="container mp-shell">
      <PageCrumb v-if="crumbs?.length" class="mp-crumb" :items="crumbs" />

      <header class="mp-hero" :data-tone="tone">
        <span class="mp-hero__glow" aria-hidden="true" />
        <span class="mp-hero__grid" aria-hidden="true" />

        <div class="mp-hero__main">
          <span class="mp-hero__icon" aria-hidden="true">
            <AppIcon :name="icon" :size="24" />
          </span>

          <div class="mp-hero__copy">
            <p v-if="kicker" class="mp-hero__kicker">{{ kicker }}</p>
            <h1 class="mp-hero__title">{{ title }}</h1>
            <p v-if="lead" class="mp-hero__lead">{{ lead }}</p>
          </div>

          <div v-if="$slots.actions" class="mp-hero__actions">
            <slot name="actions" />
          </div>
        </div>

        <div v-if="stats?.length" class="mp-hero__stats">
          <div v-for="item in stats" :key="item.label" class="mp-hero__stat">
            <span>{{ item.label }}</span>
            <strong>{{ item.value }}<small v-if="item.unit">{{ item.unit }}</small></strong>
          </div>
        </div>
      </header>

      <div class="mp-layout" :class="{ 'is-single': !showRail }">
        <div class="mp-main">
          <slot />
        </div>

        <aside v-if="showRail" class="mp-rail">
          <MeSectionNav v-if="nav" :active="active" />
          <slot name="aside" />
        </aside>
      </div>
    </div>
  </main>
</template>

<script setup lang="ts">
import { useSlots } from 'vue'

interface Crumb {
  label: string
  to?: string
}

interface HeroStat {
  label: string
  value: string | number
  unit?: string
}

const props = withDefaults(defineProps<{
  title: string
  lead?: string
  kicker?: string
  icon?: string
  tone?: 'pink' | 'cyan' | 'gold' | 'violet'
  crumbs?: Crumb[]
  active?: string
  stats?: HeroStat[]
  nav?: boolean
}>(), {
  lead: '',
  kicker: '',
  icon: 'user',
  tone: 'pink',
  crumbs: () => [],
  active: '',
  stats: () => [],
  nav: true,
})

const slots = useSlots()
const showRail = computed(() => props.nav || Boolean(slots.aside))
</script>
