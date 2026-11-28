<script setup lang="ts">
import { firstGlyph } from '~/utils/text'

const props = defineProps<{ avatar: string; name: string; busy: boolean }>()
const emit = defineEmits<{ pick: [file: File] }>()

const input = ref<HTMLInputElement | null>(null)
const broken = ref(false)
const shown = computed(() => (broken.value ? '' : props.avatar))
const initial = computed(() => firstGlyph(props.name, '我').toUpperCase())

watch(
  () => props.avatar,
  () => {
    broken.value = false
  },
)

function choose() {
  if (props.busy) return
  input.value?.click()
}

function onChange(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (file) emit('pick', file)
  ;(e.target as HTMLInputElement).value = ''
}
</script>

<template>
  <section class="pe-face">
    <button class="pe-face__btn" type="button" :disabled="busy" :aria-label="busy ? '头像上传中' : '更换头像'" @click="choose">
      <img v-if="shown" :src="shown" alt="" width="128" height="128" fetchpriority="high" @error="broken = true" />
      <span v-else class="pe-face__initial">{{ initial }}</span>
      <span class="pe-face__badge" aria-hidden="true">换</span>
    </button>
    <p class="pe-face__hint">{{ busy ? '正在上传头像…' : '点头像换一张，1280 像素以内就够。' }}</p>
    <input ref="input" class="pe-face__file" type="file" accept="image/*" @change="onChange" />
  </section>
</template>
