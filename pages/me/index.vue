<template>
  <main class="me">
    <div class="me__glow" aria-hidden="true" />

    <div class="me__inner">
      <header class="me-top">
        <p class="crumb"><NuxtLink to="/">首页</NuxtLink><span>/</span>我的</p>
        <p class="me-top__state" :class="{ 'is-online': logged }">
          <span aria-hidden="true" />{{ logged ? 'SIGNED IN' : 'GUEST MODE' }}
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
      />

      <MeStats :stats="stats" :logged="logged" />

      <div class="me-body" :class="{ 'is-guest': !logged }">
        <div class="me-body__main">
          <MeGrid :entries="grid" />
          <MeRows
            v-if="logged"
            :entries="rows"
            :busy="busy"
            :quit-label="quitLabel"
            @logout="signOut"
          />
        </div>

        <aside v-if="logged" class="me-body__side">
          <MeWallet :assets="assets" :currency="currency" :hint="inviteHint" />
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
 * 「我的」页。数据与动作都在 `composables/useMeCenter.ts`，界面拆在 `components/me/*`。
 * 视觉参考 gta6cartel.com/profile 的 HUD 面板语言，内容仍对齐 App `pages/tabPage/user.vue`：
 *  - 不做「管理中心 / 圈子管理中心」；
 *  - 我的帖子 / 收藏 / 动态 / 关注 / 粉丝 / 每日任务 / 收支明细都是真页面；
 *  - 账号与安全入口保留，订单/店铺/实名/蓝V/邀请/钱包继续按站点开关显示。
 */
const auth = useAuth()
const center = await useMeCenter()

/** 解构出来才是顶层 ref，模板才会自动解包（嵌套在对象里会被当成 ref 对象，恒真） */
const {
  logged,
  uid,
  name,
  handle,
  avatar,
  logo,
  intro,
  level,
  isVip,
  currency,
  inviteHint,
  assets,
  memberSince,
  stats,
  signLabel,
  signNote,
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
