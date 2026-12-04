<template>
  <section class="mc-hero">
    <div class="mc-hero__wash" aria-hidden="true" />
    <div class="mc-hero__grid" aria-hidden="true" />

    <div class="mc-hero__main">
      <div class="mc-hero__avatar">
        <div class="mc-hero__face" :class="{ 'is-loaded': loaded }">
          <span class="mc-hero__initial" aria-hidden="true">{{ initial }}</span>
          <img
            v-if="face"
            ref="faceEl"
            :src="face"
            :alt="logged ? name : 'ViceTable'"
            width="176"
            height="176"
            fetchpriority="high"
            decoding="async"
            @load="loaded = true"
            @error="broken = true"
          >
          <UserVerifyBadge v-if="logged && verified" :verified-name="verifiedName" />
        </div>
        <span class="mc-hero__signal" :class="{ 'is-on': logged }" aria-hidden="true" />
      </div>

      <div class="mc-hero__copy">
        <p class="mc-hero__eyebrow">
          <span class="mc-hero__eyebrow-dot" aria-hidden="true" />
          {{ logged ? '社区账号' : '访客模式' }}
          <span v-if="logged && uid" class="mc-hero__serial">#{{ String(uid).padStart(4, '0') }}</span>
        </p>

        <div class="mc-hero__nameline">
          <h1 class="mc-hero__name" :class="{ 'is-vip': isVip }">{{ name }}</h1>
          <UserBadges v-if="logged" :level="level" :vip="isVip" />
        </div>

        <p class="mc-hero__handle">{{ logged ? '@' + handle : '游客会话 · 未登录' }}</p>
        <p class="mc-hero__intro">{{ intro }}</p>

        <div class="mc-hero__meta">
          <span v-if="logged && memberSince" class="mc-chip">
            <AppIcon name="clock" :size="12" />
            加入于 {{ memberSince }}
          </span>
          <span v-if="logged && verified" class="mc-chip mc-chip--ok">
            <AppIcon name="shield" :size="12" />
            {{ verifyLabel }}
          </span>
          <NuxtLink v-if="logged && uid" class="mc-hero__view" :to="`/user/${uid}?from=me`">
            查看主页<AppIcon name="chevron" :size="12" />
          </NuxtLink>
        </div>

        <div v-if="logged && progress" class="mc-level">
          <div class="mc-level__head">
            <span>等级进度</span>
            <b>Lv.{{ level }}</b>
            <small v-if="progress.maxed">已满级</small>
            <small v-else>还差 {{ progress.remain }} 经验</small>
          </div>
          <div class="mc-level__bar" role="progressbar" :aria-valuenow="Math.round(progress.percent)" aria-valuemin="0" aria-valuemax="100" :aria-label="`等级 ${level} 到 ${progress.nextLevel} 的进度`">
            <span :style="{ width: Math.max(2, progress.percent) + '%' }" />
          </div>
        </div>
      </div>

      <div class="mc-hero__actions">
        <NuxtLink class="mc-btn mc-btn--primary" :to="logged ? '/me/signin' : '/login?from=/me'">
          <AppIcon :name="logged ? 'check' : 'user'" :size="15" />
          {{ logged ? label : '登录账号' }}
        </NuxtLink>
        <p class="mc-hero__note">{{ note }}</p>
        <div v-if="logged" class="mc-hero__subtle">
          <NuxtLink class="mc-btn mc-btn--ghost" to="/settings/profile?from=me">
            <AppIcon name="edit" :size="14" />编辑资料
          </NuxtLink>
          <NuxtLink v-if="uid" class="mc-btn mc-btn--quiet" :to="`/user/${uid}?from=me`">
            个人主页<AppIcon name="chevron" :size="12" />
          </NuxtLink>
        </div>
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
  progress?: {
    level: number
    nextLevel: number
    remain: number
    percent: number
    maxed: boolean
  } | null
}>()

/** 头像加载失败就退回首字母，别留一个空圆 */
const broken = ref(false)
const loaded = ref(false)
const faceEl = ref<HTMLImageElement | null>(null)

/** SSR 图片可能在 hydration 前就加载完，mounted 时补一次状态 */
function syncLoaded() {
  const img = faceEl.value
  if (img?.complete && img.naturalWidth > 0) loaded.value = true
}

onMounted(syncLoaded)
watch(
  () => [props.avatar, props.logo],
  async () => {
    broken.value = false
    loaded.value = false
    await nextTick()
    syncLoaded()
  }
)
const face = computed(() => {
  if (broken.value) return ''
  return props.avatar || props.logo
})
const initial = computed(() => {
  if (!props.logged) return 'V'
  return initialUpper(props.name)
})
const verifyLabel = computed(() => {
  const value = String(props.verifiedName || '').trim()
  if (!value) return '蓝V认证'
  return value.endsWith('认证') ? value : value + '认证'
})
</script>
