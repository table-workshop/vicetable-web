<template>
  <Transition name="dawn-top">
    <button
      v-if="visible"
      class="dawn-top"
      type="button"
      aria-label="回到顶部"
      title="回到顶部"
      @click="toTop"
    >
      <svg class="dawn-top__ring" viewBox="0 0 48 48" aria-hidden="true">
        <circle class="dawn-top__track" cx="24" cy="24" r="19" />
        <circle
          class="dawn-top__progress"
          cx="24"
          cy="24"
          r="19"
          :stroke-dasharray="CIRCUMFERENCE"
          :stroke-dashoffset="dashOffset"
        />
      </svg>
      <svg class="dawn-top__arrow" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 19V5M6 11l6-6 6 6" />
      </svg>
    </button>
  </Transition>
</template>

<script setup lang="ts">
const RADIUS = 19
const CIRCUMFERENCE = 2 * Math.PI * RADIUS
const visible = ref(false)
const progress = ref(0)
let frame = 0

const dashOffset = computed(() => CIRCUMFERENCE * (1 - progress.value))

function read() {
  const doc = document.documentElement
  const max = doc.scrollHeight - window.innerHeight
  progress.value = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
  visible.value = window.scrollY > 520
}

function onScroll() {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    read()
  })
}

function toTop() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
}

onMounted(() => {
  read()
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll)
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
  if (frame) cancelAnimationFrame(frame)
})
</script>
