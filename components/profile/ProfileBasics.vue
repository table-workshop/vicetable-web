<script setup lang="ts">
import type { Gender } from '~/composables/useProfileEdit'
import { GENDERS, NAME_MAX } from '~/composables/useProfileEdit'

const props = defineProps<{ name: string; gender: Gender; bg: string; disabled: boolean }>()
const emit = defineEmits<{
  'update:name': [value: string]
  'update:gender': [value: Gender]
  'pick-bg': [file: File]
}>()

const bgText = computed(() => (props.bg ? '已设置' : '未设置'))

function onName(e: Event) {
  emit('update:name', (e.target as HTMLInputElement).value)
}

function onGender(e: Event) {
  emit('update:gender', (e.target as HTMLSelectElement).value as Gender)
}

function onBg(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) emit('pick-bg', file)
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
        :maxlength="NAME_MAX"
        :disabled="disabled"
        placeholder="请输入名称"
        autocomplete="nickname"
        @input="onName"
      />
    </div>

    <div class="pe-row">
      <span class="pe-row__k">背景图</span>
      <span class="pe-row__v pe-row__v--bg">
        <img v-if="bg" class="pe-bg" :src="bg" alt="" />
        <span :class="{ 'is-muted': !bg }">{{ bgText }}</span>
      </span>
      <label class="pe-pick" :class="{ 'is-busy': disabled }">
        <input class="pe-pick__input" type="file" accept="image/*" :disabled="disabled" @change="onBg" />
        更换
      </label>
    </div>

    <div class="pe-row pe-row--last">
      <label class="pe-row__k" for="pe-gender">性别</label>
      <select id="pe-gender" class="pe-select" :value="gender" :disabled="disabled" @change="onGender">
        <option v-for="g in GENDERS" :key="g.value" :value="g.value">{{ g.label }}</option>
      </select>
    </div>

    <p class="pe-tip">名字最多 {{ NAME_MAX }} 个字，不能带空格；背景图选中后立即上传保存。</p>
  </section>
</template>
