<template>
  <section class="si-card si-cal" aria-label="签到日历">
    <div class="si-cal__head">
      <button class="si-cal__arrow" type="button" @click="$emit('change', -1)">上月</button>
      <p class="si-cal__month">{{ monthLabel }}</p>
      <button class="si-cal__arrow" type="button" @click="$emit('change', 1)">下月</button>
    </div>
    <div class="si-cal__week" aria-hidden="true">
      <span v-for="w in weekLabels" :key="w" class="si-cal__weekday">{{ w }}</span>
    </div>
    <div class="si-cal__grid">
      <span
        v-for="(cell, i) in cells"
        :key="cell.date || 'blank-' + i"
        class="si-cal__cell"
        :class="{
          'is-empty': !cell.date,
          'is-signed': cell.signed,
          'is-today': cell.isToday,
          'is-muted': cell.date && !cell.signed && !cell.isToday
        }"
        :aria-label="cell.date ? `${cell.date}${cell.signed ? ' 已签到' : cell.isToday ? ' 今天' : ''}` : undefined"
      >
        <template v-if="cell.date">
          <span class="si-cal__day">{{ cell.day }}</span>
          <span v-if="cell.signed" class="si-cal__check" aria-hidden="true">✓</span>
        </template>
      </span>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { SigninCell } from '~/composables/useSigninCenter'

/** 纯展示：月历头部 + 7 列格子；翻月交给页面 composable。 */
defineProps<{
  monthLabel: string
  weekLabels: string[]
  cells: SigninCell[]
}>()

defineEmits<{ change: [delta: number] }>()
</script>
