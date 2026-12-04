<script setup lang="ts">
type ShopSelectOption = {
  value: string | number
  label: string
  disabled?: boolean
}

const props = withDefaults(defineProps<{
  modelValue: string | number
  options: ShopSelectOption[]
  placeholder?: string
  ariaLabel?: string
  disabled?: boolean
}>(), {
  placeholder: '请选择',
  ariaLabel: '选择',
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: string | number]
}>()

const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const open = ref(false)
const activeIndex = ref(-1)
const placement = ref<'bottom' | 'top'>('bottom')

const selectedIndex = computed(() =>
  props.options.findIndex(option => String(option.value) === String(props.modelValue)),
)

const selected = computed(() => (selectedIndex.value >= 0 ? props.options[selectedIndex.value] : null))
const display = computed(() => selected.value?.label || props.placeholder)

const enabledIndexes = computed(() =>
  props.options.map((option, index) => (option.disabled ? -1 : index)).filter(index => index >= 0),
)

function updatePlacement() {
  const node = trigger.value
  if (!node) return
  const rect = node.getBoundingClientRect()
  const estimated = Math.min(props.options.length * 42 + 14, 288)
  const below = window.innerHeight - rect.bottom - 12
  const above = rect.top - 12
  placement.value = below < estimated && above > below ? 'top' : 'bottom'
}

function openMenu() {
  if (props.disabled) return
  updatePlacement()
  open.value = true
  const selected = selectedIndex.value
  activeIndex.value = selected >= 0 && !props.options[selected]?.disabled
    ? selected
    : (enabledIndexes.value[0] ?? -1)
  nextTick(scrollActiveIntoView)
}

function closeMenu(refocus = false) {
  if (!open.value) return
  open.value = false
  if (refocus) nextTick(() => trigger.value?.focus())
}

function toggleMenu() {
  if (open.value) closeMenu(true)
  else openMenu()
}

function pick(option: ShopSelectOption) {
  if (option.disabled) return
  emit('update:modelValue', option.value)
  closeMenu(true)
}

function moveActive(direction: 1 | -1) {
  const indexes = enabledIndexes.value
  if (!indexes.length) return
  const current = indexes.indexOf(activeIndex.value)
  const next = current < 0
    ? (direction > 0 ? 0 : indexes.length - 1)
    : (current + direction + indexes.length) % indexes.length
  activeIndex.value = indexes[next]
  nextTick(scrollActiveIntoView)
}

function scrollActiveIntoView() {
  if (!open.value || activeIndex.value < 0) return
  const node = root.value?.querySelector<HTMLElement>(`[data-option-index="${activeIndex.value}"]`)
  node?.scrollIntoView({ block: 'nearest' })
}

function onKeydown(event: KeyboardEvent) {
  if (props.disabled) return

  if (!open.value) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
      event.preventDefault()
      openMenu()
    }
    return
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    moveActive(1)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    moveActive(-1)
  } else if (event.key === 'Home') {
    event.preventDefault()
    activeIndex.value = enabledIndexes.value[0] ?? -1
    nextTick(scrollActiveIntoView)
  } else if (event.key === 'End') {
    event.preventDefault()
    activeIndex.value = enabledIndexes.value.at(-1) ?? -1
    nextTick(scrollActiveIntoView)
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    const option = props.options[activeIndex.value]
    if (option) pick(option)
  } else if (event.key === 'Escape') {
    event.preventDefault()
    closeMenu(true)
  } else if (event.key === 'Tab') {
    closeMenu()
  }
}

function onPointerDown(event: PointerEvent) {
  if (!open.value) return
  const target = event.target as Node | null
  if (target && root.value?.contains(target)) return
  closeMenu()
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (!open.value) return
  if (event.key === 'Escape') {
    event.preventDefault()
    closeMenu(true)
  } else if (event.key === 'Tab') {
    closeMenu()
  }
}

watch(open, (value) => {
  if (!value) activeIndex.value = -1
})

watch(() => props.modelValue, () => {
  if (open.value) {
    const index = selectedIndex.value
    activeIndex.value = index >= 0 ? index : (enabledIndexes.value[0] ?? -1)
  }
})

onMounted(() => {
  document.addEventListener('pointerdown', onPointerDown, true)
  document.addEventListener('keydown', onDocumentKeydown, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointerDown, true)
  document.removeEventListener('keydown', onDocumentKeydown, true)
})
</script>

<template>
  <div ref="root" class="pselect" :class="{ 'is-open': open, 'is-top': placement === 'top', 'is-disabled': disabled }">
    <button
      ref="trigger"
      type="button"
      class="pselect__trigger"
      :disabled="disabled"
      :aria-label="ariaLabel"
      aria-haspopup="listbox"
      :aria-expanded="open"
      @click="toggleMenu"
      @keydown="onKeydown"
    >
      <span class="pselect__value" :class="{ 'is-placeholder': !selected }">{{ display }}</span>
      <AppIcon class="pselect__chevron" name="chevron" :size="15" />
    </button>

    <div v-if="open" class="pselect__menu" role="listbox" :aria-label="ariaLabel">
      <button
        v-for="(option, index) in options"
        :key="`${option.value}`"
        type="button"
        class="pselect__option"
        :class="{
          'is-selected': index === selectedIndex,
          'is-active': index === activeIndex,
        }"
        :data-option-index="index"
        role="option"
        :aria-selected="index === selectedIndex"
        :aria-disabled="option.disabled || undefined"
        :disabled="option.disabled"
        @click="pick(option)"
        @mouseenter="activeIndex = index"
      >
        <span class="pselect__label">{{ option.label }}</span>
        <AppIcon v-if="index === selectedIndex" class="pselect__check" name="check" :size="14" />
      </button>
    </div>
  </div>
</template>
