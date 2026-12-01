<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '设置', to: '/settings' }, { label: '关于我们' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">关于我们</h1>
    </header>

    <section class="st-brand">
      <img v-if="logo" class="st-brand__logo" :src="logo" :alt="name" />
      <h2 class="st-brand__name">{{ name }}</h2>
      <p class="st-brand__meta">{{ company }}</p>
      <p v-if="beian" class="st-brand__meta">
        <a class="st-brand__link" href="https://beian.miit.gov.cn/" target="_blank" rel="noopener">备案号 {{ beian }}</a>
      </p>
      <p class="st-brand__meta">Copyright © 2023-{{ year }} {{ company }} {{ name }} All Rights Reserved</p>
    </section>

    <p class="st-note">站点名称、标志与主体信息来自后台站点配置。</p>

    <ul class="st-list">
      <li v-for="row in legalRows" :key="row.to">
        <NuxtLink class="st-row" :to="row.to">
          <span class="st-row__text">
            <span class="st-row__label">{{ row.label }}</span>
            <span class="st-row__desc">{{ row.desc }}</span>
          </span>
          <span class="st-row__go">去看看</span>
        </NuxtLink>
      </li>
    </ul>
  </main>
</template>

<script setup lang="ts">
/**
 * 对齐 App `pages/user/about.vue` 的品牌块与四条法务入口。
 * App 的「联系我们」三个接口仍在上游 404/302，不在此处放死入口（见 API_ISSUES 第 26 条）。
 */
const { app } = useAppInfo()
const { name, company, beian, year } = useSiteIdentity()

const logo = computed(() => String(app.value?.logo || ''))

const legalRows = [
  { to: '/settings/faq', label: '常见问题', desc: '账号、浏览、发布与互动等常见疑问。' },
  { to: '/settings/agreement', label: '用户协议', desc: '使用本站服务前请先阅读。' },
  { to: '/settings/privacy-policy', label: '隐私政策', desc: '了解我们收集哪些信息以及如何使用。' },
  { to: '/settings/disclaimer', label: '免责声明', desc: '平台性质、内容责任与使用风险说明。' }
]

useHead(() => ({ title: '关于我们 · ' + name.value }))
</script>
