<template>
  <main class="mlist legal">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" to="/settings/about"><AppIcon name="back" :size="15" /></NuxtLink>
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
