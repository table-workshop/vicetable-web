<template>
  <main class="mlist legal">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '设置', to: '/settings' }, { label: title }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">{{ title }}</h1>
    </header>

    <p v-if="intro" class="legal__intro">{{ intro }}</p>

    <article class="legal__body">
      <slot />
    </article>

    <p v-if="updated" class="legal__updated">最近更新：{{ updated }}</p>
  </main>
</template>

<script setup lang="ts">
defineProps<{
  title: string
  intro?: string
  updated?: string
}>()
</script>
