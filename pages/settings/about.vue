<template>
  <main class="mlist">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" to="/settings">←</NuxtLink>
      <h1 class="mlist__title">关于我们</h1>
    </header>

    <section class="st-brand">
      <img v-if="logo" class="st-brand__logo" :src="logo" :alt="name" />
      <h2 class="st-brand__name">{{ name }}</h2>
      <p v-if="subject" class="st-brand__meta">{{ subject }}</p>
      <p v-if="beian" class="st-brand__meta">备案号 {{ beian }}</p>
      <p class="st-brand__meta">© {{ year }} {{ name }}</p>
    </section>

    <p class="st-note">站点名称、标志与主体信息来自后台站点配置。</p>
  </main>
</template>

<script setup lang="ts">
/**
 * 对齐 App `pages/user/about.vue` 的品牌块：logo + 站点名 + 主体 + 备案 + 版权。
 * App 另外四行（常见问题/用户协议/隐私政策/免责声明）是 App 内置长文，
 * 网页端没有对应页面，不放假入口；「联系我们」三个上游接口已 404（API_ISSUES 第 26 条）。
 */
const { app } = useAppInfo()

const name = computed(() => String(app.value?.name || 'ViceTable'))
const logo = computed(() => String(app.value?.logo || ''))
const subject = computed(() => String(app.value?.appSubject || '').trim())
const beian = computed(() => String(app.value?.appBeianNo || '').trim())
const year = new Date().getFullYear()

useHead(() => ({ title: '关于我们 · ' + name.value }))
</script>