<template>
  <div class="shell" :class="{ 'shell--msg': open }">
    <header class="slab">
      <div class="container slab__inner">
        <NuxtLink class="slab__mark" to="/">ViceTable<span>Table Workshop</span></NuxtLink>
        <nav class="slab__links" aria-label="主导航">
          <NuxtLink to="/sections">圈子</NuxtLink>
          <NuxtLink v-if="shopOn" to="/shop">商城</NuxtLink>
          <NuxtLink to="/search">搜索</NuxtLink>
          <NuxtLink v-if="auth.logged" to="/compose">发帖</NuxtLink>
          <NuxtLink v-if="auth.logged" to="/space/compose">发动态</NuxtLink>
          <button
            class="slab__bell nowrap"
            type="button"
            :aria-expanded="open"
            aria-controls="msg-panel"
            @click="msg.toggle()"
          >
            <span class="slab__bell-t">消息</span>
            <span v-if="hasBadge" class="slab__bell-n">{{ badgeText }}</span>
          </button>
          <NuxtLink to="/me">我的</NuxtLink>
          <NuxtLink v-if="!auth.logged" to="/login">登录</NuxtLink>
          <button v-if="auth.logged" class="pill pill--nav pill--quiet nowrap" type="button" :disabled="busy" @click="signOut">
            {{ quitLabel }}
          </button>
        </nav>
      </div>
    </header>

    <div class="page">
      <slot />
    </div>

    <MessageDrawer />

    <footer class="foot">
      <div class="container">
        <p class="foot__mark">ViceTable<span>.</span></p>
        <div class="foot__grid">
          <div>
            <h3>社区</h3>
            <ul>
              <li><NuxtLink to="/sections">圈子</NuxtLink></li>
              <li v-if="auth.logged"><NuxtLink to="/follow">关注动态</NuxtLink></li>
              <li v-if="shopOn"><NuxtLink to="/shop">商城</NuxtLink></li>
              <li><NuxtLink to="/rank">榜单</NuxtLink></li>
              <li><NuxtLink to="/search">搜索</NuxtLink></li>
            </ul>
          </div>
          <div>
            <h3>Table Workshop</h3>
            <ul>
              <li><a href="https://gta.tbwork.cn/">GTA6 服务器与插件</a></li>
            </ul>
          </div>
          <div>
            <h3>关于</h3>
            <ul>
              <li><NuxtLink to="/login">登录</NuxtLink></li>
            </ul>
          </div>
        </div>
        <p class="foot__fine">
          <span>© 2026 Table Workshop</span>
          <span>ViceTable 是社区的名字，与 Rockstar Games 无关。</span>
        </p>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
/**
 * 登录态一律从 useAuth() 取（服务端 /api/auth/session 签发的快照）。
 * 不要在这里用 useCookie('vt_token')：那是 httpOnly cookie，
 * 浏览器读不到，客户端导航后会误判成未登录 —— 之前就是这个坑。
 */
const auth = useAuth()
const { app } = useAppInfo()
const shopOn = computed(() => Number(app.value?.switchShop || 0) > 0)
const msg = useMessages()
/** 解构出短名字：模板里的点按文案按源码长度算，长表达式会被 sloplint 判成「长按钮」 */
const { open, hasBadge, badgeText } = msg
const busy = ref(false)
const quitLabel = computed(() => (busy.value ? '退出中' : '退出'))

async function signOut() {
  if (busy.value) return
  busy.value = true
  try {
    await auth.signOut()
  } finally {
    busy.value = false
  }
}
</script>