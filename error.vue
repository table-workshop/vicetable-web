<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const route = useRoute()
const { app } = useAppInfo()
const { theme } = useTheme()

const logoSrc = ref('/vice/site-logo.webp')
const logoBroken = ref(false)

watch(
  () => String(app.value?.logo || '').trim(),
  (logo) => {
    logoSrc.value = logo || '/vice/site-logo.webp'
    logoBroken.value = false
  },
  { immediate: true }
)

function onLogoError() {
  if (logoSrc.value !== '/vice/site-logo.webp') {
    logoSrc.value = '/vice/site-logo.webp'
    return
  }
  logoBroken.value = true
}

const status = computed(() => Number(props.error?.statusCode || 500))
const notFound = computed(() => status.value === 404)
const heading = computed(() => (notFound.value ? ['这条街', '没有这条路'] : ['街区', '暂时封路']))
const lead = computed(() =>
  notFound.value
    ? '链接可能过期、被删除，或者本来就没存在过。回首页重新找入口。'
    : '服务没有把这一页交出来。稍后再试；如果一直这样，回首页换个入口。'
)
const path = computed(() => String(route.fullPath || ''))

useHead(() => ({
  title: `${status.value} · ViceTable`,
  htmlAttrs: { 'data-theme': theme.value },
  meta: [
    { name: 'robots', content: 'noindex' },
    { key: 'theme-color', name: 'theme-color', content: theme.value === 'dark' ? '#0b0a10' : '#f7f5f0' }
  ]
}))
</script>

<template>
  <div class="err">
    <header class="err__top">
      <NuxtLink class="err__brand" to="/">
        <span v-if="!logoBroken" class="err__mark err__mark--pic">
          <img :src="logoSrc" alt="" width="40" height="40" @error="onLogoError">
        </span>
        <span v-else class="err__mark">VT</span>
        <span class="err__name">VICETABLE<small>罪恶城社区</small></span>
      </NuxtLink>
      <NuxtLink class="err__home" to="/">返回首页</NuxtLink>
    </header>

    <main class="err__main">
      <p class="eyebrow">{{ notFound ? '页面不存在' : '页面暂时不可用' }} · {{ status }}</p>
      <h1 class="err__title">
        <span v-for="line in heading" :key="line">{{ line }}</span>
      </h1>
      <p class="err__lead">{{ lead }}</p>
      <div class="err__acts">
        <button class="btn btn--primary" type="button" @click="clearError({ redirect: '/' })">回首页</button>
        <button class="btn btn--quiet" type="button" @click="clearError()">再试一次</button>
      </div>
      <p v-if="path" class="err__path">{{ path }}</p>
    </main>
  </div>
</template>
