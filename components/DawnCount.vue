<template>
  <span class="dawn-count">{{ displayText }}</span>
</template>

<script setup lang="ts">
import { formatNumber } from '~/utils/formatApp'

const props = withDefaults(defineProps<{
  value?: number | string | null
  duration?: number
}>(), {
  value: 0,
  duration: 460
})

const finalValue = computed(() => {
  const n = Number(props.value)
  return Number.isFinite(n) ? n : 0
})

const display = ref(finalValue.value)
const displayText = computed(() => formatNumber(Math.round(display.value)))
let frame = 0

function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function stop() {
  if (frame) cancelAnimationFrame(frame)
  frame = 0
}

function animateTo(to: number) {
  stop()
  if (reducedMotion() || props.duration <= 0) {
    display.value = to
    return
  }
  const startedAt = performance.now()
  const start = display.value
  const delta = to - start
  if (Math.abs(delta) < 0.5) {
    display.value = to
    return
  }
  const step = (now: number) => {
    const progress = Math.min(1, (now - startedAt) / props.duration)
    const eased = 1 - Math.pow(1 - progress, 3)
    display.value = start + delta * eased
    if (progress < 1) frame = requestAnimationFrame(step)
    else frame = 0
  }
  frame = requestAnimationFrame(step)
}

watch(finalValue, (to, from) => {
  if (to === from) return
  animateTo(to)
})

onBeforeUnmount(stop)
</script>
