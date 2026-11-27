<script setup lang="ts">
defineProps<{ rows: { key: string; label: string; value: string; muted: boolean }[] }>()
</script>

<template>
  <section v-if="rows.length" class="pe-card">
    <h2 class="pe-h">认证</h2>

    <div v-for="(r, i) in rows" :key="r.key" class="pe-row" :class="{ 'pe-row--last': i === rows.length - 1 }">
      <span class="pe-row__k">{{ r.label }}</span>
      <span class="pe-row__v" :class="{ 'is-muted': r.muted }">{{ r.value }}</span>
      <NuxtLink v-if="r.muted" class="pe-pick" :to="'/me/identify'">去认证</NuxtLink>
    </div>

  </section>
</template>
