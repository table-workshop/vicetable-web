<template>
  <div class="shell" :class="{ 'shell--msg': open }">
    <header class="topbar">
      <div class="container topbar__inner">
        <NuxtLink class="brand" to="/" aria-label="ViceTable 首页">
          <span class="brand__mark" aria-hidden="true">VT</span>
          <span class="brand__text">
            <b>VICETABLE</b>
            <em>罪恶城社区</em>
          </span>
        </NuxtLink>

        <nav class="nav" aria-label="主导航">
          <NuxtLink to="/" active-class="is-on"><AppIcon name="home" :size="16" /><span>首页</span></NuxtLink>
          <NuxtLink to="/sections" active-class="is-on"><AppIcon name="grid" :size="16" /><span>圈子</span></NuxtLink>
          <NuxtLink to="/rank" active-class="is-on"><AppIcon name="trophy" :size="16" /><span>榜单</span></NuxtLink>
          <NuxtLink v-if="shopOn" to="/shop" active-class="is-on"><AppIcon name="bag" :size="16" /><span>商城</span></NuxtLink>
          <NuxtLink v-if="auth.logged" to="/follow" active-class="is-on"><AppIcon name="heart" :size="16" /><span>关注</span></NuxtLink>
        </nav>

        <form class="topsearch" action="/search" role="search">
          <AppIcon class="topsearch__icon" name="search" :size="16" />
          <input ref="searchInput" name="q" type="search" placeholder="搜索主题、圈子、用户" aria-label="全站搜索" autocomplete="off">
          <kbd class="topsearch__kbd" aria-hidden="true">/</kbd>
        </form>

        <div class="topbar__acts">
          <NuxtLink v-if="auth.logged" class="btn btn--primary" to="/compose"><AppIcon name="plus" :size="16" /><span>发帖</span></NuxtLink>
          <NuxtLink v-else class="btn btn--primary" to="/login"><AppIcon name="user" :size="16" /><span>登录</span></NuxtLink>

          <button
            class="msg-btn"
            type="button"
            :aria-expanded="open"
            aria-controls="msg-panel"
            aria-label="消息"
            @click="msg.toggle()"
          >
            <AppIcon name="message" :size="20" />
            <span v-if="hasBadge" class="msg-btn__n">{{ badgeText }}</span>
          </button>

          <NuxtLink v-if="auth.logged" class="userchip" to="/me" aria-label="我的">
            <img v-if="auth.user?.avatar" class="userchip__ava" :src="auth.user.avatar" alt="">
            <span v-else class="userchip__ava userchip__ava--txt">{{ initial }}</span>
            <span class="userchip__name">{{ auth.user?.screenName || auth.user?.name || '我的' }}</span>
            <UserVerifyBadge
              v-if="Number(auth.user?.lvrz || 0) > 0"
              class="userchip__verify"
              :verified-name="auth.user?.lvrzName"
            />
          </NuxtLink>
        </div>
      </div>
    </header>

    <div class="page">
      <slot />
    </div>

    <MessageDrawer />

    <nav class="mobilenav" aria-label="移动端导航">
      <NuxtLink to="/" active-class="is-on"><AppIcon name="home" :size="19" /><span>首页</span></NuxtLink>
      <NuxtLink to="/sections" active-class="is-on"><AppIcon name="grid" :size="19" /><span>圈子</span></NuxtLink>
      <NuxtLink v-if="auth.logged" to="/compose" active-class="is-on"><AppIcon name="plus" :size="19" /><span>发帖</span></NuxtLink>
      <NuxtLink v-else to="/login" active-class="is-on"><AppIcon name="user" :size="19" /><span>登录</span></NuxtLink>
      <NuxtLink v-if="auth.logged" to="/me" active-class="is-on"><AppIcon name="user" :size="19" /><span>我的</span></NuxtLink>
      <NuxtLink v-else to="/search" active-class="is-on"><AppIcon name="search" :size="19" /><span>搜索</span></NuxtLink>
    </nav>

    <footer class="foot">
      <div class="container foot__inner">
        <div class="foot__brand">
          <p class="foot__mark">VICETABLE<span>.</span></p>
          <p class="foot__desc">Table Workshop 的 GTA6 玩家社区。罪恶城情报、服务器插件实战、圈子与动态。</p>
          <p class="foot__note">与 Rockstar Games 无关。</p>
        </div>
        <div class="foot__col">
          <h3>社区</h3>
          <ul>
            <li><NuxtLink to="/sections">圈子</NuxtLink></li>
            <li v-if="auth.logged"><NuxtLink to="/follow">关注动态</NuxtLink></li>
            <li><NuxtLink to="/rank">榜单</NuxtLink></li>
            <li><NuxtLink to="/search">搜索</NuxtLink></li>
          </ul>
        </div>
        <div class="foot__col">
          <h3>站点</h3>
          <ul>
            <li v-if="shopOn"><NuxtLink to="/shop">商城</NuxtLink></li>
            <li><NuxtLink to="/settings/about">关于我们</NuxtLink></li>
            <li><NuxtLink to="/settings/faq">常见问题</NuxtLink></li>
            <li><a href="https://gta.tbwork.cn/" target="_blank" rel="noopener">GTA6 服务器</a></li>
          </ul>
        </div>
        <div class="foot__col">
          <h3>条款</h3>
          <ul>
            <li><NuxtLink to="/settings/agreement">用户协议</NuxtLink></li>
            <li><NuxtLink to="/settings/privacy-policy">隐私政策</NuxtLink></li>
            <li><NuxtLink to="/settings/disclaimer">免责声明</NuxtLink></li>
          </ul>
        </div>
      </div>
      <div class="container foot__fine">
        <span>© 2026 Table Workshop</span>
        <span>ViceTable · 罪恶城社区</span>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
/**
 * 全局外壳：导航、搜索、消息、页脚。
 * 登录态从 useAuth() 取（服务端签发的快照），不要直接读 httpOnly cookie。
 */
const auth = useAuth()
const { app } = useAppInfo()
const shopOn = computed(() => Number(app.value?.switchShop || 0) > 0)
const msg = useMessages()
const { open, hasBadge, badgeText } = msg

const searchInput = ref<HTMLInputElement | null>(null)
const initial = computed(() => String(auth.user?.screenName || auth.user?.name || '我').slice(0, 1).toUpperCase())

function onKey(e: KeyboardEvent) {
  if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
  const t = e.target as HTMLElement | null
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
  e.preventDefault()
  searchInput.value?.focus()
}

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>
