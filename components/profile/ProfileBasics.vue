<script setup lang="ts">
import type { Gender } from '~/composables/useProfileEdit'
import { GENDERS, NAME_MAX } from '~/composables/useProfileEdit'

const props = defineProps<{ name: string; gender: Gender; bg: string; disabled: boolean }>()
const emit = defineEmits<{ 'update:name': [value: string]; 'update:gender': [value: Gender] }>()

const genders = GENDERS
const max = NAME_MAX
const bgText = computed(() => (props.bg ? '已设置' : '未设置'))

function onName(e: Event) {
  emit('update:name', (e.target as HTMLInputElement).value)
}

function onGender(e: Event) {
  emit('update:gender', (e.target as HTMLSelectElement).value as Gender)
}
</script>

<template>
  <section class="pe-card">
    <h2 class="pe-h">基本</h2>

    <div class="pe-row">
      <label class="pe-row__k" for="pe-name">名字</label>
      <input
        id="pe-name"
        class="pe-input"
        type="text"
        :value="name"
        :maxlength="max"
        :disabled="disabled"
        placeholder="请输入名称"
        autocomplete="nickname"
        @input="onName"
      />
    </div>

    <div class="pe-row">
      <span class="pe-row__k">背景图</span>
      <span class="pe-row__v">{{ bgText }}</span>
      <span class="pe-soon">待开放</span>
    </div>

    <div class="pe-row pe-row--last">
      <label class="pe-row__k" for="pe-gender">性别</label>
      <select id="pe-gender" class="pe-select" :value="gender" :disabled="disabled" @change="onGender">
        <option v-for="g in genders" :key="g.value" :value="g.value">{{ g.label }}</option>
      </select>
    </div>

    <p class="pe-tip">名字最多 {{ max }} 个字，不能带空格；背景图要单独的上传页，先留着。</p>
  </section>
</template>
