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
        <UserVerifyBadge v-if="verified" :verified-name="verifiedName" />
      </div>
      <div class="me-hero__text">
        <div class="me-hero__nameline">
          <h1 class="me-hero__name" :class="{ 'is-vip': isVip }">{{ name }}</h1>
          <UserBadges v-if="logged" :level="level" :vip="isVip" />
        </div>
        <p v-if="intro" class="me-hero__intro">{{ intro }}</p>
      </div>
      <div class="me-hero__signbox">
        <NuxtLink class="me-hero__sign" :to="logged ? '/me/signin' : '/login?from=/me'">
          {{ logged ? label : '去登录' }}
        </NuxtLink>
        <p class="me-hero__note">{{ note }}</p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { initialUpper } from '~/utils/text'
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
  verified?: boolean
  verifiedName?: string
}>()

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
  return initialUpper(props.name)
})
</script>
