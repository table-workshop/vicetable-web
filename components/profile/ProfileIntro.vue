<script setup lang="ts">
import { INTRO_MAX, INTRO_MAX_LINES } from '~/composables/useProfileEdit'

const props = defineProps<{ intro: string; over: boolean; disabled: boolean }>()
const emit = defineEmits<{ 'update:intro': [value: string] }>()

const count = computed(() => `${props.intro.length}/${INTRO_MAX}`)

/** 长度由 `maxlength` 卡住，这里只把输入搬给父级 */
function onInput(e: Event) {
  emit('update:intro', (e.target as HTMLTextAreaElement).value)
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
      :maxlength="INTRO_MAX"
      :disabled="disabled"
      rows="5"
      placeholder="输入个人简介"
      @input="onInput"
    />
    <p class="pe-sub">
      <span>{{ count }}</span>
      <span v-if="over" class="pe-sub__warn">已超 {{ INTRO_MAX_LINES }} 行，提交时会自动截取</span>
    </p>
  </section>
</template>