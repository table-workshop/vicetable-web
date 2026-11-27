<template>
  <main class="me">
    <MeIdentity
      :name="name"
      :avatar="avatar"
      :logo="logo"
      :intro="intro"
      :level="level"
      :is-vip="isVip"
      :logged="logged"
      :label="signLabel"
      :note="signNote"
      :disabled="signDisabled"
      :busy="signBusy"
      @sign="signin"
    />

    <MeVipBar v-if="logged" :is-vip="isVip" />

    <MeWallet
      v-if="logged"
      :assets="assets"
      :currency="currency"
      :hint="inviteHint"
    />

    <MeGrid :entries="grid" />

    <MeRows
      v-if="logged"
      :entries="rows"
      :busy="busy"
      :quit-label="quitLabel"
      :note="soonNote"
      @logout="signOut"
    />

    <p v-if="note" class="me__note">{{ note }}</p>
  </main>
</template>

<script setup lang="ts">
/**
 * 「我的」页。数据与动作都在 `composables/useMeCenter.ts`，界面拆在 `components/me/*`。
 * 对齐 App `StarAPP源码/ViceTable/pages/tabPage/user.vue`，但按用户要求：
 *  - 不做「管理中心 / 圈子管理中心」；
 *  - 已有真页面：我的帖子 / 收藏 / 动态 / 关注 / 粉丝 / 每日任务 / 收支明细；
 *  - 订单/店铺/实名/蓝V/邀请/任务/钱包都有真页面；只剩管理中心与账号安全没做。
 */
const auth = useAuth()
const center = await useMeCenter()

/** 解构出来才是顶层 ref，模板才会自动解包（嵌套在对象里会被当成 ref 对象，恒真） */
const {
  logged,
  name,
  avatar,
  logo,
  intro,
  level,
  isVip,
  currency,
  inviteHint,
  assets,
  signLabel,
  signNote,
  signDisabled,
  signBusy,
  grid,
  rows,
  soonNote,
  note,
  signin
} = center

const busy = ref(false)
const quitLabel = computed(() => (busy.value ? '退出中' : '退出登录'))

async function signOut() {
  if (busy.value) return
  busy.value = true
  try {
    await auth.logout()
    await navigateTo('/')
  } finally {
    busy.value = false
  }
}

useHead(() => ({ title: logged.value ? name.value + ' · 我的' : '我的 · ViceTable' }))
</script>
