<template>
  <img
    v-if="level > 0"
    class="ub-level"
    :src="`/app/badges/lv${level}.png`"
    :alt="`Lv.${level}`"
    :title="`等级 Lv.${level}`"
    decoding="async"
  >
</template>

<script setup lang="ts">
/** App `localpic/lv0..lv9.png`，levelOf() 与 App getLever() 同口径 */
const props = defineProps<{ level?: number }>()
const level = computed(() => {
  const n = Math.trunc(Number(props.level || 0))
  return Number.isFinite(n) ? Math.min(9, Math.max(0, n)) : 0
})
</script>
