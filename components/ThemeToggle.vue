<template>
  <button
    class="iconbtn themebtn"
    type="button"
    :aria-label="isDark ? '切换到浅色主题' : '切换到深色主题'"
    :title="isDark ? '切换到浅色主题' : '切换到深色主题'"
    @click="toggleTheme"
  >
    <AppIcon :name="isDark ? 'moon' : 'sun'" :size="18" />
  </button>
</template>

<script setup lang="ts">
const { isDark, toggleTheme } = useTheme()
</script>
