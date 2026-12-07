<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <RouteSkeleton />
  <ImageLightbox />
</template>

<script setup lang="ts">
const { theme } = useTheme()

useHead(() => ({
  htmlAttrs: {
    'data-theme': theme.value
  },
  meta: [
    {
      key: 'theme-color',
      name: 'theme-color',
      content: theme.value === 'dark' ? '#0b0a10' : '#f7f5f0'
    }
  ]
}))
</script>
