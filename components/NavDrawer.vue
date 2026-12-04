<template>
  <div ref="root" class="navdrawer">
    <button
      class="navdrawer__toggle"
      type="button"
      :aria-expanded="open"
      aria-controls="navdrawer-panel"
      aria-label="打开导航菜单"
      @click="open = !open"
    >
      <AppIcon :name="open ? 'close' : 'menu'" :size="20" />
    </button>

    <Transition name="navdrawer">
      <div v-if="open" id="navdrawer-panel" class="navdrawer__panel">
        <nav class="navdrawer__grid" aria-label="全站导航">
          <NuxtLink
            v-for="item in items"
            :key="item.to"
            :to="item.to"
            class="navdrawer__item"
            active-class="is-on"
            @click="open = false"
          >
            <span class="navdrawer__icon">
              <img v-if="item.img" :src="item.img" alt="" width="22" height="22">
              <AppIcon v-else :name="item.icon" :size="20" />
            </span>
            <span>{{ item.label }}</span>
          </NuxtLink>
        </nav>

        <div class="navdrawer__theme">
          <span class="navdrawer__theme-label">外观</span>
          <div class="navdrawer__theme-switch" role="group" aria-label="主题">
            <button
              type="button"
              :aria-pressed="theme === 'light'"
              @click="setTheme('light')"
            >
              <AppIcon name="sun" :size="15" />
              <span>浅色</span>
            </button>
            <button
              type="button"
              :aria-pressed="theme === 'dark'"
              @click="setTheme('dark')"
            >
              <AppIcon name="moon" :size="15" />
              <span>深色</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
interface NavLink {
  label: string
  to: string
  icon: string
  img?: string
}

defineProps<{ items: NavLink[] }>()

const route = useRoute()
const open = ref(false)
const root = ref<HTMLElement | null>(null)
const { theme, setTheme } = useTheme()

function onDocClick(event: MouseEvent) {
  if (!open.value) return
  const target = event.target as Node | null
  if (target && root.value?.contains(target)) return
  open.value = false
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') open.value = false
}

function onResize() {
  if (open.value && window.innerWidth > 928) open.value = false
}

watch(() => route.fullPath, () => { open.value = false })

onMounted(() => {
  document.addEventListener('pointerdown', onDocClick)
  window.addEventListener('keydown', onKey)
  window.addEventListener('resize', onResize)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocClick)
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', onResize)
})
</script>
