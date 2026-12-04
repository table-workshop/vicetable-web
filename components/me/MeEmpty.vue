<template>
  <section class="mp-empty">
    <span class="mp-empty__icon" aria-hidden="true">
      <AppIcon :name="icon" :size="24" />
    </span>
    <h2 class="mp-empty__title">{{ title }}</h2>
    <p v-if="lead" class="mp-empty__lead">{{ lead }}</p>
    <div v-if="$slots.actions" class="mp-empty__actions">
      <slot name="actions" />
    </div>
  </section>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  title: string
  lead?: string
  icon?: string
}>(), {
  lead: '',
  icon: 'file',
})
</script>
