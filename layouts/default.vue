<template>
  <div class="shell" :class="{ 'shell--msg': open }">
    <header class="topbar">
      <div class="container topbar__inner">
        <NuxtLink class="brand" to="/" aria-label="ViceTable 首页">
          <span v-if="siteLogo" class="brand__logo">
            <img src="/vice/site-logo.webp" alt="" width="34" height="34">
          </span>
          <span v-else class="brand__mark" aria-hidden="true">VT</span>
          <span class="brand__text">
            <b>VICETABLE</b>
            <em>罪恶城社区</em>
          </span>
        </NuxtLink>

        <nav ref="navEl" class="nav" :class="{ 'is-ready': navReady }" aria-label="主导航" @mouseleave="hoveredNav = null">
          <span class="nav__pill" :style="pillStyle" aria-hidden="true" />
          <NuxtLink
            v-for="(item, index) in navItems"
            :key="item.to"
            :to="item.to"
            :class="{ 'is-on': activeNav === index, 'is-hover': hoveredNav === index }"
            :aria-current="activeNav === index ? 'page' : undefined"
            @mouseenter="hoveredNav = index"
            @focus="hoveredNav = index"
            @blur="hoveredNav = null"
          >
            <AppIcon :name="item.icon" :size="16" />
            <span>{{ item.label }}</span>
          </NuxtLink>
        </nav>

        <form class="searchbox searchbox--compact searchbox--top" action="/search" role="search">
          <AppIcon class="searchbox__icon" name="search" :size="17" />
          <input ref="searchInput" name="q" type="search" placeholder="搜索主题、圈子、用户" aria-label="全站搜索" autocomplete="off">
          <kbd class="searchbox__kbd" aria-hidden="true">/</kbd>
        </form>

        <div class="topbar__acts">
          <NuxtLink v-if="!auth.logged" class="btn btn--primary topbar__post" to="/login"><AppIcon name="user" :size="16" /><span>登录</span></NuxtLink>

          <NuxtLink class="iconbtn topbar__searchm" to="/search" aria-label="搜索">
            <AppIcon name="search" :size="20" />
          </NuxtLink>

          <ThemeToggle class="topbar__theme" />

          <button
            class="msg-btn"
            type="button"
            :aria-expanded="open"
            aria-controls="msg-panel"
            :aria-label="hasBadge ? `消息，${badgeText} 条未读` : '消息'"
            @click="msg.toggle()"
          >
            <AppIcon name="message" :size="20" />
            <span v-if="hasBadge" :key="badgeText" class="msg-btn__n">{{ badgeText }}</span>
          </button>

          <UserMenu v-if="auth.logged" />
          <NavDrawer :items="navItems" />
        </div>
      </div>
      <span v-if="xmasOn" class="xmas-garland" aria-hidden="true" />
    </header>

    <div class="page">
      <slot />
    </div>

    <MessageDrawer />
    <DawnBackToTop />
    <ChristmasTree v-if="xmasOn" />
    <ChristmasSnow v-if="xmasOn" />

    <nav class="mobilenav" aria-label="移动端导航">
      <NuxtLink to="/" active-class="is-on"><AppIcon name="home" :size="19" /><span>首页</span></NuxtLink>
      <NuxtLink to="/sections" active-class="is-on"><AppIcon name="grid" :size="19" /><span>圈子</span></NuxtLink>
      <NuxtLink to="/moments" active-class="is-on"><AppIcon name="comment" :size="19" /><span>动态</span></NuxtLink>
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
            <li><NuxtLink to="/moments">动态</NuxtLink></li>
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
        <span v-if="xmasOn" class="foot__xmas">Merry Christmas from Vice City</span>
        <button
          class="xmas-toggle"
          type="button"
          :aria-pressed="xmasOn"
          :title="xmasOn ? '关闭圣诞装饰' : '开启圣诞装饰'"
          @click="christmas.toggleChristmas()"
        >
          <span class="xmas-toggle__dot" aria-hidden="true" />
          <span>{{ xmasOn ? '圣诞模式：开' : '圣诞模式：关' }}</span>
        </button>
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
const christmas = useChristmas()
const { enabled: xmasOn } = christmas
const { app } = useAppInfo()
const shopOn = computed(() => Number(app.value?.switchShop || 0) > 0)
const siteLogo = computed(() => Boolean(String(app.value?.logo || '').trim()))
const msg = useMessages()
const { open, hasBadge, badgeText } = msg

const navItems = computed(() => {
  const items = [
    { label: '首页', to: '/', icon: 'home' },
    { label: '圈子', to: '/sections', icon: 'grid' },
    { label: '动态', to: '/moments', icon: 'comment' },
    { label: '榜单', to: '/rank', icon: 'trophy' }
  ]
  if (shopOn.value) items.push({ label: '商城', to: '/shop', icon: 'bag' })
  if (auth.logged) items.push({ label: '关注', to: '/follow', icon: 'heart' })
  return items
})

const route = useRoute()
const navEl = ref<HTMLElement | null>(null)
const navReady = ref(false)
const hoveredNav = ref<number | null>(null)
const pillStyle = ref<Record<string, string>>({
  width: '0px',
  height: '0px',
  opacity: '0',
  transform: 'translate3d(0px, 0px, 0px)'
})

const activeNav = computed(() => navItems.value.findIndex((item) => {
  const path = route.path
  if (item.to === '/') return path === '/'
  if (item.to === '/sections') return path === '/sections' || path.startsWith('/section/')
  if (item.to === '/moments') return path === '/moments' || path.startsWith('/space/')
  return path === item.to || path.startsWith(`${item.to}/`)
}))
const shownNav = computed(() => hoveredNav.value ?? activeNav.value)

function measurePill() {
  const nav = navEl.value
  if (!nav) return
  const link = nav.querySelectorAll<HTMLElement>('a')[shownNav.value]
  if (!link) {
    pillStyle.value = { ...pillStyle.value, opacity: '0' }
    return
  }
  const navRect = nav.getBoundingClientRect()
  const linkRect = link.getBoundingClientRect()
  navReady.value = true
  pillStyle.value = {
    width: `${linkRect.width}px`,
    height: `${linkRect.height}px`,
    opacity: '1',
    transform: `translate3d(${linkRect.left - navRect.left}px, ${linkRect.top - navRect.top}px, 0)`
  }
}

let navObserver: ResizeObserver | null = null

watch(
  [activeNav, hoveredNav, () => navItems.value.length],
  () => nextTick(measurePill)
)
watch(() => navItems.value.length, (length) => {
  if (hoveredNav.value !== null && hoveredNav.value >= length) hoveredNav.value = null
})
watch(() => route.fullPath, () => {
  hoveredNav.value = null
  nextTick(measurePill)
})

onMounted(() => {
  nextTick(measurePill)
  if (navEl.value && typeof ResizeObserver !== 'undefined') {
    navObserver = new ResizeObserver(() => measurePill())
    navObserver.observe(navEl.value)
    navEl.value.querySelectorAll('a').forEach((link) => navObserver?.observe(link))
  }
  if (document.fonts?.ready) document.fonts.ready.then(measurePill)
})

onBeforeUnmount(() => {
  navObserver?.disconnect()
  navObserver = null
})

const searchInput = ref<HTMLInputElement | null>(null)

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
