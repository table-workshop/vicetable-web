<script setup lang="ts">
export type AppSelectOption = {
  value: string | number
  label: string
  group?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<{
  modelValue: string | number
  options: AppSelectOption[]
  placeholder?: string
  ariaLabel?: string
  disabled?: boolean
  id?: string
  variant?: 'default' | 'compact'
}>(), {
  placeholder: '请选择',
  ariaLabel: '选择',
  disabled: false,
  id: undefined,
  variant: 'default',
})

const emit = defineEmits<{
  'update:modelValue': [value: string | number]
  press: []
}>()

const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const menu = ref<HTMLElement | null>(null)
const open = ref(false)
const activeIndex = ref(-1)
const placement = ref<'bottom' | 'top'>('bottom')
const menuStyle = ref<Record<string, string>>({})

const selectedIndex = computed(() =>
  props.options.findIndex(option => String(option.value) === String(props.modelValue)),
)

const selected = computed(() => (selectedIndex.value >= 0 ? props.options[selectedIndex.value] : null))
const display = computed(() => selected.value?.label || props.placeholder)

const enabledIndexes = computed(() =>
  props.options.map((option, index) => (option.disabled ? -1 : index)).filter(index => index >= 0),
)

function updateMenuStyle() {
  const node = trigger.value
  if (!node || typeof window === 'undefined') return
  const rect = node.getBoundingClientRect()
  const gap = 6
  const edge = 8
  const width = Math.min(
    Math.max(rect.width, props.variant === 'compact' ? 168 : 0),
    window.innerWidth - edge * 2,
  )
  const estimated = Math.min(props.options.length * 38 + 18, 300)
  const below = window.innerHeight - rect.bottom - gap - edge
  const above = rect.top - gap - edge
  const top = below < estimated && above > below
  placement.value = top ? 'top' : 'bottom'
  menuStyle.value = {
    left: `${Math.min(Math.max(rect.left, edge), window.innerWidth - width - edge)}px`,
    width: `${width}px`,
    maxHeight: `${Math.max(120, Math.min(300, top ? above : below))}px`,
    ...(top
      ? { bottom: `${window.innerHeight - rect.top + gap}px` }
      : { top: `${rect.bottom + gap}px` }),
  }
}

function scrollActiveIntoView() {
  if (!open.value || activeIndex.value < 0) return
  const container = menu.value
  const node = container?.querySelector<HTMLElement>(`[data-option-index="${activeIndex.value}"]`)
  if (!container || !node) return
  const nodeRect = node.getBoundingClientRect()
  const box = container.getBoundingClientRect()
  const offset = 4
  if (nodeRect.top < box.top + offset) container.scrollTop -= box.top + offset - nodeRect.top
  else if (nodeRect.bottom > box.bottom - offset) container.scrollTop += nodeRect.bottom - box.bottom + offset
}

function openMenu() {
  if (props.disabled) return
  updateMenuStyle()
  open.value = true
  const current = selectedIndex.value
  activeIndex.value = current >= 0 && !props.options[current]?.disabled
    ? current
    : (enabledIndexes.value[0] ?? -1)
  nextTick(() => {
    updateMenuStyle()
    scrollActiveIntoView()
  })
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

function pick(option: AppSelectOption) {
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
  if (target && (root.value?.contains(target) || menu.value?.contains(target))) return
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

function onViewportChange(event: Event) {
  if (!open.value) return
  const target = event.target
  if (target instanceof Node && menu.value?.contains(target)) return
  closeMenu()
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
  window.addEventListener('resize', onViewportChange)
  window.addEventListener('scroll', onViewportChange, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointerDown, true)
  document.removeEventListener('keydown', onDocumentKeydown, true)
  window.removeEventListener('resize', onViewportChange)
  window.removeEventListener('scroll', onViewportChange, true)
})
</script>

<template>
  <div ref="root" class="asel" :class="[`asel--${variant}`, { 'is-open': open, 'is-top': placement === 'top', 'is-disabled': disabled }]">
    <button
      :id="id"
      ref="trigger"
      type="button"
      class="asel__trigger"
      :disabled="disabled"
      :aria-label="ariaLabel"
      aria-haspopup="listbox"
      :aria-expanded="open"
      @mousedown="emit('press')"
      @click="toggleMenu"
      @keydown="onKeydown"
    >
      <span v-if="$slots.prefix" class="asel__prefix"><slot name="prefix" /></span>
      <span class="asel__value" :class="{ 'is-placeholder': !selected }">{{ display }}</span>
      <AppIcon class="asel__chevron" name="chevron" :size="15" />
    </button>

    <Teleport to="body">
      <div
        v-if="open"
        ref="menu"
        class="asel__menu"
        :style="menuStyle"
        role="listbox"
        :aria-label="ariaLabel"
      >
        <template v-for="(option, index) in options" :key="`${option.value}`">
          <p v-if="option.group && (index === 0 || options[index - 1]?.group !== option.group)" class="asel__group">
            {{ option.group }}
          </p>
          <button
            type="button"
            class="asel__option"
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
            <span class="asel__label">{{ option.label }}</span>
            <AppIcon v-if="index === selectedIndex" class="asel__check" name="check" :size="14" />
          </button>
        </template>
      </div>
    </Teleport>
  </div>
</template>
