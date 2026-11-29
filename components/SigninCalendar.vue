<!--
  签到月历 —— 对齐 App `pages/user/signin.vue:60-90`：
  左右换月、星期行、格子里「当天 / 已签（实心底）」。
-->
<template>
  <section class="si-card" aria-label="签到月历">
    <div class="si-cal__head">
      <button class="si-cal__arrow" type="button" @click="emit('change', -1)">上月</button>
      <h2 class="si-cal__month">{{ monthLabel }}</h2>
      <button class="si-cal__arrow" type="button" @click="emit('change', 1)">下月</button>
    </div>

    <div class="si-cal__week" aria-hidden="true">
      <span v-for="label in weekLabels" :key="label">{{ label }}</span>
    </div>

    <div class="si-cal__grid" role="list">
      <span
        v-for="(cell, i) in cells"
        :key="cell.date || 'pad' + i"
        role="listitem"
        class="si-cal__cell"
        :class="{ 'is-muted': !cell.day, 'is-today': cell.isToday, 'is-signed': cell.signed }"
      >
        <span class="si-cal__day">{{ cell.day }}</span>
        <span v-if="cell.signed" class="si-cal__check">✓</span>
      </span>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { SigninCell } from '~/composables/useSigninCenter'

defineProps<{
  monthLabel: string
  weekLabels: string[]
  cells: SigninCell[]
}>()

const emit = defineEmits<{ change: [delta: number] }>()
</script>