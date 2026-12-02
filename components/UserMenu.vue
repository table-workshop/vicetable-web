<template>
  <div ref="root" class="usermenu">
    <button
      ref="trigger"
      class="userchip userchip--btn"
      type="button"
      aria-haspopup="menu"
      :aria-expanded="open"
      aria-controls="user-menu"
      aria-label="账号菜单"
      @click="toggle"
    >
      <span class="userchip__face">
        <img v-if="auth.user?.avatar" class="userchip__ava" :src="auth.user.avatar" alt="">
        <span v-else class="userchip__ava userchip__ava--txt">{{ initial }}</span>
        <UserVerifyBadge
          v-if="Number(auth.user?.lvrz || 0) > 0"
          class="userchip__verify"
          :verified-name="auth.user?.lvrzName"
        />
      </span>
      <span class="userchip__name">{{ displayName }}</span>
      <AppIcon class="userchip__caret" :class="{ 'is-open': open }" name="down" :size="14" />
    </button>

    <Transition name="usermenu">
      <div v-if="open" id="user-menu" class="usermenu__panel" role="menu" aria-label="账号菜单">
        <div class="usermenu__head">
          <span class="usermenu__face">
            <img v-if="auth.user?.avatar" class="usermenu__ava" :src="auth.user.avatar" alt="">
            <span v-else class="usermenu__ava usermenu__ava--txt">{{ initial }}</span>
            <UserVerifyBadge
              v-if="Number(auth.user?.lvrz || 0) > 0"
              :verified-name="auth.user?.lvrzName"
            />
          </span>
          <div class="usermenu__identity">
            <span class="usermenu__nameline">
              <b>{{ displayName }}</b>
              <UserBadges :level="level" :vip="auth.user?.isvip" />
            </span>
            <span>@{{ handle }}</span>
          </div>
        </div>

        <div class="usermenu__list">
          <NuxtLink
            v-for="item in items"
            :key="item.to"
            class="usermenu__item"
            :to="item.to"
            role="menuitem"
            @click="close"
          >
            <span class="usermenu__icon"><AppIcon :name="item.icon" :size="16" /></span>
            <span class="usermenu__copy">
              <b>{{ item.label }}</b>
              <small>{{ item.note }}</small>
            </span>
          </NuxtLink>
        </div>

        <button class="usermenu__signout" type="button" role="menuitem" :disabled="busy" @click="quit">
          <span class="usermenu__icon"><AppIcon name="logout" :size="16" /></span>
          <span class="usermenu__copy"><b>{{ busy ? '退出中' : '退出登录' }}</b></span>
        </button>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { levelOf } from '~/utils/formatApp'

const auth = useAuth()
const route = useRoute()
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const open = ref(false)
const busy = ref(false)

const displayName = computed(() => String(auth.user?.screenName || auth.user?.name || '我的'))
const handle = computed(() => String(auth.user?.name || auth.user?.screenName || ''))
const initial = computed(() => displayName.value.slice(0, 1).toUpperCase())
const level = computed(() => levelOf(Number(auth.user?.experience || 0)))
const items = computed(() => [
  { label: '个人主页', note: '个人中心与资料', icon: 'user', to: '/me' },
  { label: '发布帖子', note: '写一篇社区主题', icon: 'edit', to: '/compose' },
  { label: '发布动态', note: '分享一条短动态', icon: 'flame', to: '/space/compose' }
])

function toggle() {
  open.value = !open.value
}

function close() {
  open.value = false
}

function onPointerDown(e: PointerEvent) {
  if (!open.value) return
  if (!root.value?.contains(e.target as Node)) close()
}

function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !open.value) return
  close()
  trigger.value?.focus()
}

async function quit() {
  if (busy.value) return
  busy.value = true
  try {
    await auth.signOut('/')
  } finally {
    busy.value = false
    close()
  }
}

watch(() => route.fullPath, close)

onMounted(() => {
  document.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('keydown', onKey)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointerDown)
  document.removeEventListener('keydown', onKey)
})
</script>
