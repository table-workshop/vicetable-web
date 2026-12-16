<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <RouteSkeleton />
  <ImageLightbox />
</template>

<script setup lang="ts">
const { theme } = useTheme()
const { enabled: xmasEnabled } = useChristmas()

useHead(() => ({
  htmlAttrs: {
    'data-theme': theme.value,
    'data-xmas': xmasEnabled.value ? 'on' : 'off'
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
