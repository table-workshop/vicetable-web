<script setup lang="ts">
/** 榜单两张页面共用的页头：面包屑、标题、说明、榜单切换和关键数据。 */
const props = defineProps<{
  active: 'posts' | 'users'
  eyebrow: string
  title: string
  lead: string
  period?: string
}>()

const crumbs = computed(() => props.active === 'users'
  ? [{ label: '首页', to: '/' }, { label: '圈子', to: '/sections' }, { label: '榜单', to: '/rank' }, { label: '用户榜' }]
  : [{ label: '首页', to: '/' }, { label: '圈子', to: '/sections' }, { label: '榜单' }])
</script>

<template>
  <section class="lb-hero">
    <div class="lb-hero__grid" aria-hidden="true" />
    <div class="lb-hero__seal" aria-hidden="true">
      <AppIcon name="trophy" :size="128" :stroke-width="0.7" />
      <span>RANK</span>
    </div>
    <div class="container lb-hero__inner">
      <PageCrumb :items="crumbs" />

      <div class="lb-hero__head">
        <div class="lb-hero__copy">
          <p class="lb-eyebrow"><span aria-hidden="true" />{{ eyebrow }}</p>
          <h1>{{ title }}</h1>
          <p class="lb-lead">{{ lead }}</p>
          <div class="lb-hero__meta">
            <span v-if="period" class="lb-hero__period">
              <AppIcon name="clock" :size="14" />
              {{ period }}
            </span>
            <slot name="meta" />
          </div>
        </div>

        <nav class="lb-switch" aria-label="榜单类型">
          <NuxtLink to="/rank" class="lb-switch__link" :class="{ 'is-on': active === 'posts' }">
            <AppIcon name="trophy" :size="16" />
            <span>作品榜</span>
          </NuxtLink>
          <NuxtLink to="/rank/users" class="lb-switch__link" :class="{ 'is-on': active === 'users' }">
            <AppIcon name="user" :size="16" />
            <span>用户榜</span>
          </NuxtLink>
        </nav>
      </div>

      <div class="lb-facts">
        <slot name="facts" />
      </div>
    </div>
  </section>
</template>
