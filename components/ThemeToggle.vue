<template>
  <button
    class="theme-switch"
    :class="{ 'is-dark': isDark }"
    type="button"
    role="switch"
    :aria-checked="isDark"
    :aria-label="isDark ? '切换到浅色主题' : '切换到深色主题'"
    :title="isDark ? '切换到浅色主题' : '切换到深色主题'"
    @click="toggleTheme"
  >
    <span class="theme-switch__icon theme-switch__icon--sun"><AppIcon name="sun" :size="14" /></span>
    <span class="theme-switch__icon theme-switch__icon--moon"><AppIcon name="moon" :size="14" /></span>
    <span class="theme-switch__thumb" aria-hidden="true" />
  </button>
</template>

<script setup lang="ts">
const { isDark, toggleTheme } = useTheme()
</script>
