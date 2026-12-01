<script setup lang="ts">
/** 全站统一面包屑：首页 / 栏目 / 当前页。最后一项不生成链接。 */
interface CrumbItem {
  label: string
  to?: string
}

defineProps<{ items: CrumbItem[] }>()
</script>

<template>
  <nav class="crumb page-crumb" aria-label="面包屑">
    <template v-for="(item, index) in items" :key="`${item.label}-${index}`">
      <span v-if="index > 0" class="page-crumb__sep" aria-hidden="true">/</span>
      <NuxtLink v-if="item.to && index < items.length - 1" :to="item.to">{{ item.label }}</NuxtLink>
      <span
        v-else
        class="page-crumb__label"
        :aria-current="index === items.length - 1 ? 'page' : undefined"
      >{{ item.label }}</span>
    </template>
  </nav>
</template>
