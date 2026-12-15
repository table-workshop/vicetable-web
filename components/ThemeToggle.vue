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
    <span class="theme-switch__stars" aria-hidden="true">
      <i v-for="i in 3" :key="i" :style="{ '--i': i }" />
    </span>
    <span class="theme-switch__thumb" aria-hidden="true">
      <svg class="theme-switch__rays" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
        <path v-for="i in 8" :key="i" d="M18 3v2.6" :transform="`rotate(${(i - 1) * 45} 18 18)`" />
      </svg>
    </span>
  </button>
</template>

<script setup lang="ts">
const { isDark, toggleTheme } = useTheme()
</script>
