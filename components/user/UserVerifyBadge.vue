<template>
  <img
    class="ub-verify"
    src="/app/badges/rz.png"
    :alt="verifiedName ? `${verifiedName}认证` : '蓝V认证'"
    :title="verifiedName ? `${verifiedName}认证` : '蓝V认证'"
    loading="lazy"
    decoding="async"
  >
</template>

<script setup lang="ts">
defineProps<{ verifiedName?: string }>()
</script>
