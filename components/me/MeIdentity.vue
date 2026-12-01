<template>
  <section class="me-hero me-card">
    <div class="me-hero__top">
      <p class="me-kicker"><span class="me-kicker__dot" aria-hidden="true" />PROFILE / 个人中心</p>
      <p class="me-hero__serial">{{ serial }}</p>
    </div>

    <div class="me-hero__main">
      <div class="me-hero__avatar">
        <div class="me-hero__face">
          <img
            v-if="face"
            :src="face"
            :alt="logged ? name : 'ViceTable'"
            width="176"
            height="176"
            fetchpriority="high"
            @error="broken = true"
          >
          <span v-else class="me-hero__initial" aria-hidden="true">{{ initial }}</span>
          <UserVerifyBadge v-if="logged && verified" :verified-name="verifiedName" />
        </div>
        <span class="me-hero__level">LV.{{ level }}</span>
      </div>

      <div class="me-hero__copy">
        <div class="me-hero__nameline">
          <h1 class="me-hero__name" :class="{ 'is-vip': isVip }">{{ name }}</h1>
          <UserBadges v-if="logged" :level="level" :vip="isVip" />
        </div>
        <p class="me-hero__handle">{{ logged ? '@' + handle : '登录后查看你的个人主页' }}</p>
        <p class="me-hero__intro">{{ intro }}</p>
        <div class="me-hero__meta">
          <span v-if="logged && memberSince" class="me-chip">加入于 {{ memberSince }}</span>
          <span v-if="logged && verified" class="me-chip me-chip--ok">{{ verifiedName || '蓝V' }}认证</span>
          <NuxtLink v-if="logged && uid" class="me-hero__view" :to="'/user/' + uid">
            查看主页<AppIcon name="chevron" :size="12" />
          </NuxtLink>
        </div>
      </div>

      <div class="me-hero__actions">
        <NuxtLink class="me-btn me-btn--primary" :to="logged ? '/me/signin' : '/login?from=/me'">
          {{ logged ? label : '登录账号' }}
        </NuxtLink>
        <p class="me-hero__note">{{ note }}</p>
        <NuxtLink v-if="logged" class="me-btn me-btn--ghost" to="/settings/profile">
          <AppIcon name="edit" :size="14" />编辑资料
        </NuxtLink>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { initialUpper } from '~/utils/text'

const props = defineProps<{
  name: string
  handle: string
  avatar: string
  logo: string
  intro: string
  level: number
  isVip: boolean
  logged: boolean
  label: string
  note: string
  uid: number
  memberSince: string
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
const serial = computed(() => (props.logged && props.uid ? `VT-${String(props.uid).padStart(4, '0')}` : 'VT-GUEST'))
</script>
