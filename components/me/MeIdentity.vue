<template>
  <section class="me-hero">
    <p class="crumb"><NuxtLink to="/">首页</NuxtLink> / 我的</p>
    <div class="me-hero__id">
      <div class="me-hero__face">
        <img
          v-if="face"
          :src="face"
          :alt="logged ? name : 'ViceTable'"
          width="208"
          height="208"
          fetchpriority="high"
          @error="broken = true"
        />
        <span v-else class="me-hero__initial" aria-hidden="true">{{ initial }}</span>
      </div>
      <div class="me-hero__text">
        <h1 class="me-hero__name" :class="{ 'is-vip': isVip }">{{ name }}</h1>
        <p v-if="intro" class="me-hero__intro">{{ intro }}</p>
        <p v-if="logged" class="me-hero__lv">Lv.{{ level }}<span v-if="isVip"> · 会员</span></p>
      </div>
      <div class="me-hero__signbox">
        <button
          v-if="logged"
          class="me-hero__sign"
          type="button"
          :disabled="disabled || busy"
          @click="$emit('sign')"
        >
          {{ label }}
        </button>
        <NuxtLink v-else class="me-hero__sign" to="/login?from=/me">去登录</NuxtLink>
        <p class="me-hero__note">{{ note }}</p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { firstGlyph } from '~/utils/text'
const props = defineProps<{
  name: string
  avatar: string
  logo: string
  intro: string
  level: number
  isVip: boolean
  logged: boolean
  label: string
  note: string
  disabled: boolean
  busy: boolean
}>()

defineEmits<{ sign: [] }>()

/** 头像加载失败就退回首字母，别留一个空圆 */
const broken = ref(false)
watch(
  () => props.avatar,
  () => {
    broken.value = false
  }
)
const face = computed(() => {
  if (broken.value) return ''
  return props.avatar || props.logo
})
const initial = computed(() => {
  if (!props.logged) return '·'
  return firstGlyph(props.name).toUpperCase()
})
</script>
