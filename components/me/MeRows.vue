<template>
  <section class="me-rows">
    <h2 class="me-h">账号</h2>
    <ul class="me-rows__list">
      <li v-for="entry in entries" :key="entry.key" class="me-row">
        <span class="me-row__label">{{ entry.label }}</span>
        <NuxtLink v-if="entry.to" class="me-row__go" :to="entry.to">去改</NuxtLink>
        <span v-else class="me-row__soon">待开放</span>
      </li>
      <li class="me-row">
        <button class="me-row__btn" type="button" :disabled="busy" @click="$emit('logout')">
          {{ quitLabel }}
        </button>
      </li>
    </ul>
    <p class="me-rows__note">{{ note }}</p>
  </section>
</template>

<script setup lang="ts">
import type { MeEntry } from '~/composables/useMeCenter'

/**
 * 竖排入口。App 里第一行是「管理中心 / 圈子管理中心」，网页端不做（用户明确不要）。
 * 其余入口都指向还没做的页面，标「待开放」；最后一行是网页端自己的退出登录
 * （App 的退出在 setup 页里，网页端没有该页）。
 */
defineProps<{ entries: MeEntry[]; busy: boolean; quitLabel: string; note: string }>()

defineEmits<{ logout: [] }>()
</script>
