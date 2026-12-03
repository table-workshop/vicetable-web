<template>
  <span class="list-loading" role="status" aria-live="polite">
    <span class="list-loading__dot" aria-hidden="true" />
    <span>{{ label || '正在翻页' }}</span>
  </span>
</template>

<script setup lang="ts">
defineProps<{ label?: string }>()
</script>
