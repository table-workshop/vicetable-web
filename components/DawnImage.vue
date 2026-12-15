<template>
  <img
    ref="imgEl"
    :src="src"
    :alt="alt"
    class="dawn-img"
    :class="{ 'is-waiting': pending, 'is-revealing': revealing }"
    @load="onLoad"
    @error="onError"
  >
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  src: string
  alt?: string
}>(), {
  alt: ''
})

const imgEl = ref<HTMLImageElement | null>(null)
const pending = ref(false)
const revealing = ref(false)
let revealTimer: ReturnType<typeof setTimeout> | undefined

function clearRevealTimer() {
  if (revealTimer) clearTimeout(revealTimer)
  revealTimer = undefined
}

function reveal() {
  if (!pending.value) return
  pending.value = false
  revealing.value = true
  clearRevealTimer()
  revealTimer = setTimeout(() => { revealing.value = false }, 760)
}

function onLoad() {
  if (pending.value) reveal()
}

function onError() {
  pending.value = false
  revealing.value = false
  clearRevealTimer()
}

async function syncSource() {
  clearRevealTimer()
  revealing.value = false
  await nextTick()
  const el = imgEl.value
  pending.value = Boolean(props.src && el && !el.complete)
}

onMounted(syncSource)
watch(() => props.src, syncSource)
onBeforeUnmount(clearRevealTimer)
</script>
