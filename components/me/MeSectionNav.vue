<template>
  <nav ref="navEl" class="mp-nav" aria-label="我的空间导航">
    <p class="mp-nav__title">我的空间</p>
    <div v-for="group in groups" :key="group.title" class="mp-nav__group">
      <p class="mp-nav__group-title">{{ group.title }}</p>
      <NuxtLink
        v-for="item in group.items"
        :key="item.key"
        class="mp-nav__link"
        :class="{ 'is-active': item.key === active }"
        :to="item.to"
      >
        <AppIcon :name="item.icon" :size="16" />
        <span>{{ item.label }}</span>
        <AppIcon class="mp-nav__arrow" name="chevron" :size="13" />
      </NuxtLink>
    </div>
  </nav>
</template>

<script setup lang="ts">
const props = defineProps<{ active?: string }>()
const navEl = ref<HTMLElement | null>(null)

function revealActive() {
  const nav = navEl.value
  if (!nav || nav.scrollWidth <= nav.clientWidth) return
  const current = nav.querySelector<HTMLElement>('.mp-nav__link.is-active')
  if (!current) return
  const left = current.offsetLeft - nav.clientWidth / 2 + current.offsetWidth / 2
  nav.scrollTo({ left: Math.max(0, left), behavior: 'instant' as ScrollBehavior })
}

onMounted(revealActive)
watch(() => props.active, () => nextTick(revealActive))

const groups = [
  {
    title: '内容',
    items: [
      { key: 'overview', label: '个人中心', to: '/me', icon: 'user' },
      { key: 'posts', label: '我的帖子', to: '/me/posts', icon: 'edit' },
      { key: 'moments', label: '我的动态', to: '/me/moments', icon: 'grid' },
    ],
  },
  {
    title: '关系',
    items: [
      { key: 'follows', label: '我的关注', to: '/me/follows', icon: 'link' },
      { key: 'fans', label: '粉丝列表', to: '/me/fans', icon: 'heart' },
    ],
  },
  {
    title: '交易',
    items: [
      { key: 'shop', label: '我的店铺', to: '/me/shop', icon: 'bag' },
      { key: 'orders', label: '我的订单', to: '/me/orders', icon: 'file' },
      { key: 'wallet', label: '我的钱包', to: '/me/wallet', icon: 'wallet' },
      { key: 'invite', label: '我的邀请', to: '/me/invite', icon: 'gift' },
    ],
  },
  {
    title: '成长',
    items: [
      { key: 'task', label: '每日任务', to: '/me/task', icon: 'trophy' },
      { key: 'signin', label: '签到', to: '/me/signin', icon: 'clock' },
      { key: 'buyvip', label: 'VIP 特权', to: '/me/buyvip', icon: 'crown' },
    ],
  },
  {
    title: '账户',
    items: [
      { key: 'profile', label: '编辑资料', to: '/settings/profile', icon: 'settings' },
    ],
  },
] as const
</script>
