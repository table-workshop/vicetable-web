<template>
  <main class="mc-page">
    <div class="mc-page__wash" aria-hidden="true" />
    <div class="mc-page__grid" aria-hidden="true" />

    <div class="container mc-shell">
      <header class="mc-top">
        <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '我的' }]" />
        <p class="mc-top__state" :class="{ 'is-online': logged }">
          <span aria-hidden="true" />{{ logged ? '在线 · 个人中心' : '游客模式' }}
        </p>
      </header>

      <MeIdentity
        :name="name"
        :handle="handle"
        :avatar="avatar"
        :logo="logo"
        :intro="intro"
        :level="level"
        :is-vip="isVip"
        :logged="logged"
        :label="signLabel"
        :note="signNote"
        :uid="uid"
        :member-since="memberSince"
        :verified="verified"
        :verified-name="auth.user?.lvrzName"
        :progress="progress"
      />

      <MeStats :stats="stats" :logged="logged" />

      <div class="mc-layout" :class="{ 'is-guest': !logged }">
        <div class="mc-main">
          <MeGrid :entries="grid" />
          <MeRows
            v-if="logged"
            :entries="rows"
            :busy="busy"
            :quit-label="quitLabel"
            @logout="signOut"
          />
        </div>

        <aside v-if="logged" class="mc-side">
          <MeWallet :assets="assets" :currency="currency" :hint="inviteHint" />
          <MeDaily
            :label="signLabel"
            :note="signNote"
            :signin-on="signinOn"
            :signed-today="signedToday"
            :sign-days="signDays"
          />
          <MeVipBar :is-vip="isVip" />
          <MeStatus
            :uid="uid"
            :member-since="memberSince"
            :is-vip="isVip"
            :verified="verified"
            :verified-name="auth.user?.lvrzName"
          />
        </aside>
      </div>
    </div>
  </main>
</template>

<script setup lang="ts">
/**
 * 「我的」页。数据与动作在 `composables/useMeCenter.ts`，视觉拆在 `components/me/*`。
 * 这层只负责页面骨架：身份卡、账户数据、快捷入口、账号安全与侧栏状态。
 */
const auth = useAuth()
const center = await useMeCenter()

const {
  logged,
  uid,
  name,
  handle,
  avatar,
  logo,
  intro,
  level,
  progress,
  isVip,
  currency,
  inviteHint,
  assets,
  memberSince,
  stats,
  signLabel,
  signNote,
  signinOn,
  signedToday,
  signDays,
  grid,
  rows
} = center

const verified = computed(() => Number(auth.user?.lvrz || 0) === 1)
const busy = ref(false)
const quitLabel = computed(() => (busy.value ? '退出中' : '退出登录'))

async function signOut() {
  if (busy.value) return
  busy.value = true
  try {
    await auth.signOut()
  } finally {
    busy.value = false
  }
}

useHead(() => ({ title: logged.value ? name.value + ' · 我的' : '我的 · ViceTable' }))
</script>
