<template>
  <div class="dawn-accordion" :class="`dawn-accordion--${variant}`">
    <div
      v-for="(item, index) in items"
      :key="`${index}-${item.q}`"
      class="dawn-accordion__item"
      :class="{ 'is-open': isOpen(index) }"
    >
      <button
        :id="`${uid}-trigger-${index}`"
        class="dawn-accordion__trigger"
        type="button"
        :aria-expanded="isOpen(index)"
        :aria-controls="`${uid}-panel-${index}`"
        @click="toggle(index)"
      >
        <span class="dawn-accordion__q">{{ item.q }}</span>
        <span class="dawn-accordion__icon" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="m3.5 6 4.5 4.5L12.5 6" />
          </svg>
        </span>
      </button>
      <div
        :id="`${uid}-panel-${index}`"
        class="dawn-accordion__panel"
        role="region"
        :aria-labelledby="`${uid}-trigger-${index}`"
        :inert="!isOpen(index) || undefined"
      >
        <div class="dawn-accordion__panel-inner">
          <p>{{ item.a }}</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useId } from 'vue'

interface AccordionItem {
  q: string
  a: string
}

const props = withDefaults(defineProps<{
  items: AccordionItem[]
  variant?: 'plain' | 'cards'
  multiple?: boolean
  defaultOpen?: number[]
}>(), {
  variant: 'plain',
  multiple: false,
  defaultOpen: () => []
})

const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
const open = ref<number[]>([...props.defaultOpen])

function isOpen(index: number) {
  return open.value.includes(index)
}

function toggle(index: number) {
  if (isOpen(index)) {
    open.value = open.value.filter((item) => item !== index)
    return
  }
  open.value = props.multiple ? [...open.value, index] : [index]
}

watch(() => props.items.length, (length) => {
  open.value = open.value.filter((index) => index < length)
})
</script>
