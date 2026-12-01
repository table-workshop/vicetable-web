<template>
  <section class="me-panel me-card">
    <header class="me-panel__head">
      <div>
        <p class="me-kicker"><span class="me-kicker__dot" aria-hidden="true" />ACCOUNT</p>
        <h2 class="me-panel__title">账号与安全</h2>
      </div>
      <span class="me-panel__count">{{ entries.length }} 项</span>
    </header>

    <ul class="me-rows">
      <li v-for="entry in entries" :key="entry.key" class="me-row">
        <NuxtLink class="me-row__link" :to="entry.to">
          <span class="me-row__icon"><AppIcon :name="entry.icon" :size="16" /></span>
          <span class="me-row__label">{{ entry.label }}</span>
          <span class="me-row__go">管理<AppIcon name="chevron" :size="13" /></span>
        </NuxtLink>
      </li>
      <li class="me-row">
        <button class="me-row__link me-row__link--danger" type="button" :disabled="busy" @click="$emit('logout')">
          <span class="me-row__icon"><AppIcon name="logout" :size="16" /></span>
          <span class="me-row__label">{{ quitLabel }}</span>
          <span class="me-row__go">退出<AppIcon name="chevron" :size="13" /></span>
        </button>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import type { MeEntry } from '~/composables/useMeCenter'

defineProps<{ entries: MeEntry[]; busy: boolean; quitLabel: string }>()

defineEmits<{ logout: [] }>()
</script>
