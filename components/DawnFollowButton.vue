<template>
  <button
    class="dawn-follow"
    :class="{ 'is-on': followed, 'is-busy': busy, 'is-popping': popping }"
    type="button"
    :disabled="busy"
    :aria-pressed="followed"
    :aria-label="currentLabel"
    @click="onClick"
  >
    <span class="dawn-follow__icon" aria-hidden="true">
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
        <path class="dawn-follow__plus" d="M8 3.4v9.2M3.4 8h9.2" />
        <path class="dawn-follow__check" d="m3.3 8.2 3 3.1 6.4-6.7" />
      </svg>
    </span>
    <span class="dawn-follow__labels" aria-hidden="true">
      <span class="dawn-follow__label" :class="{ 'is-active': !busy && !followed }">{{ label }}</span>
      <span class="dawn-follow__label" :class="{ 'is-active': !busy && followed }">{{ followedLabel }}</span>
      <span class="dawn-follow__label" :class="{ 'is-active': busy }">{{ busyLabel }}</span>
    </span>
  </button>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  followed: boolean
  busy?: boolean
  label?: string
  followedLabel?: string
  busyLabel?: string
}>(), {
  busy: false,
  label: '关注',
  followedLabel: '已关注',
  busyLabel: '处理中'
})

const emit = defineEmits<{ click: [event: MouseEvent] }>()
const popping = ref(false)
let popTimer: ReturnType<typeof setTimeout> | undefined

const currentLabel = computed(() => {
  if (props.busy) return props.busyLabel
  return props.followed ? props.followedLabel : props.label
})

function pop() {
  if (popTimer) clearTimeout(popTimer)
  popping.value = true
  popTimer = setTimeout(() => { popping.value = false }, 540)
}

function onClick(event: MouseEvent) {
  if (props.busy) return
  emit('click', event)
}

watch(() => props.followed, (to, from) => {
  if (to && !from) pop()
})

onBeforeUnmount(() => {
  if (popTimer) clearTimeout(popTimer)
})
</script>
