<template>
  <div
    ref="root"
    class="dawn-pilltabs"
    :class="{ 'is-ready': ready }"
    role="tablist"
    :aria-label="label"
    aria-orientation="horizontal"
  >
    <span ref="indicator" class="dawn-pilltabs__indicator" aria-hidden="true" />
    <button
      v-for="(item, index) in items"
      :key="item.key"
      class="dawn-pilltabs__tab"
      :class="{ 'is-on': active === item.key }"
      type="button"
      role="tab"
      :aria-selected="active === item.key"
      :tabindex="active === item.key ? 0 : -1"
      @click="emit('pick', item.key)"
      @keydown="onKeydown($event, index)"
    >
      <span>{{ item.label }}</span>
      <span
        v-if="item.count !== undefined && item.count !== null && item.count !== ''"
        class="dawn-pilltabs__count"
      >{{ item.count }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
interface PillTabItem {
  key: string
  label: string
  count?: number | string
}

const props = withDefaults(defineProps<{
  items: PillTabItem[]
  active: string
  label?: string
}>(), {
  label: '标签'
})

const emit = defineEmits<{ pick: [key: string] }>()

const root = ref<HTMLElement | null>(null)
const indicator = ref<HTMLElement | null>(null)
const ready = ref(false)
let previousIndex = -1
let resizeObserver: ResizeObserver | null = null
let measureFrame = 0

function activeIndex() {
  return props.items.findIndex((item) => item.key === props.active)
}

function place(initial = false) {
  const rootEl = root.value
  const bar = indicator.value
  if (!rootEl || !bar) return
  const index = activeIndex()
  const buttons = Array.from(rootEl.querySelectorAll<HTMLElement>('.dawn-pilltabs__tab'))
  const button = buttons[index]
  if (!button) {
    bar.style.opacity = '0'
    return
  }
  const rootRect = rootEl.getBoundingClientRect()
  const buttonRect = button.getBoundingClientRect()
  const border = parseFloat(getComputedStyle(rootEl).borderLeftWidth) || 0
  const left = buttonRect.left - rootRect.left - border
  const right = rootEl.clientWidth - left - buttonRect.width
  const backwards = previousIndex >= 0 && index < previousIndex
  const first = initial || !ready.value || previousIndex < 0 || index === previousIndex

  if (first) {
    bar.style.transition = 'none'
  } else {
    const lead = backwards ? 'left' : 'right'
    const trail = backwards ? 'right' : 'left'
    bar.style.transition = `${lead} .24s cubic-bezier(.5,0,.2,1), ${trail} .46s cubic-bezier(.34,1.56,.64,1) .07s`
  }
  bar.style.left = `${left}px`
  bar.style.right = `${right}px`
  bar.style.opacity = '1'
  previousIndex = index
  if (!ready.value) {
    ready.value = true
    requestAnimationFrame(() => {
      if (indicator.value) indicator.value.style.transition = ''
    })
  }
}

function schedulePlace(initial = false) {
  if (measureFrame) cancelAnimationFrame(measureFrame)
  measureFrame = requestAnimationFrame(() => {
    measureFrame = 0
    place(initial)
  })
}

function onKeydown(event: KeyboardEvent, index: number) {
  const total = props.items.length
  if (!total) return
  let next = index
  if (event.key === 'ArrowLeft') next = (index - 1 + total) % total
  else if (event.key === 'ArrowRight') next = (index + 1) % total
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = total - 1
  else return
  event.preventDefault()
  const target = root.value?.querySelectorAll<HTMLButtonElement>('.dawn-pilltabs__tab')[next]
  target?.focus()
  const item = props.items[next]
  if (item && item.key !== props.active) emit('pick', item.key)
}

watch(() => props.active, () => nextTick(() => place()))
watch(() => props.items, () => nextTick(() => place()), { deep: true })

onMounted(() => {
  nextTick(() => {
    place(true)
    if (root.value && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => schedulePlace())
      resizeObserver.observe(root.value)
    }
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => schedulePlace())
    }
  })
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  if (measureFrame) cancelAnimationFrame(measureFrame)
})
</script>
