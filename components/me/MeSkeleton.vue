<template>
  <div class="mp-skeleton" aria-hidden="true">
    <div v-for="i in rows" :key="i" class="mp-skeleton__row">
      <span class="mp-skeleton__avatar" />
      <span class="mp-skeleton__body">
        <span class="mp-skeleton__line mp-skeleton__line--title" />
        <span class="mp-skeleton__line" />
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ rows?: number }>(), { rows: 3 })
</script>
