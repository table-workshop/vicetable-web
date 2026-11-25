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
      :facts="facts"
      @sign="signin"
    />

    <MeVipBar v-if="logged" :is-vip="isVip" :until="vipUntil" />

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
 *  - 需要新增页面的入口（我的动态/邀请/店铺/订单/蓝V/每日任务/资料/实名/安全）先标「待开放」。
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
  vipUntil,
  currency,
  inviteHint,
  assets,
  facts,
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
