<script setup lang="ts">
import { INTRO_MAX, INTRO_MAX_LINES } from '~/composables/useProfileEdit'

const props = defineProps<{ intro: string; over: boolean; disabled: boolean }>()
const emit = defineEmits<{ 'update:intro': [value: string] }>()

const max = INTRO_MAX
const lineCap = INTRO_MAX_LINES
const count = computed(() => `${props.intro.length}/${max}`)

function onInput(e: Event) {
  const el = e.target as HTMLTextAreaElement
  let value = el.value
  if (value.length > max) value = value.slice(0, max)
  emit('update:intro', value)
}
</script>

<template>
  <section class="pe-card">
    <h2 class="pe-h">简介</h2>

    <label class="pe-row__k" for="pe-intro">介绍自己</label>
    <textarea
      id="pe-intro"
      class="pe-textarea"
      :value="intro"
      :maxlength="max"
      :disabled="disabled"
      rows="5"
      placeholder="输入个人简介"
      @input="onInput"
    />
    <p class="pe-sub">
      <span>{{ count }}</span>
      <span v-if="over" class="pe-sub__warn">已超 {{ lineCap }} 行，提交时会自动截取</span>
    </p>
  </section>
</template>
