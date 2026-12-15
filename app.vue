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
      content: theme.value === 'dark' ? '#09090b' : '#f3f1eb'
    }
  ]
}))
</script>
