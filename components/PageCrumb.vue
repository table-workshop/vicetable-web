<script setup lang="ts">
/** 全站统一面包屑：胶囊标签 + 箭头分隔，最后一项为当前页。 */
interface CrumbItem {
  label: string
  to?: string
  icon?: string
}

defineProps<{ items: CrumbItem[] }>()

function iconOf(item: CrumbItem, index: number) {
  return item.icon || (index === 0 && item.label === '首页' ? 'home' : '')
}
</script>

<template>
  <nav class="crumb page-crumb" aria-label="面包屑">
    <template v-for="(item, index) in items" :key="`${item.label}-${index}`">
      <span v-if="index > 0" class="page-crumb__sep" aria-hidden="true">
        <AppIcon name="chevron" :size="13" />
      </span>
      <NuxtLink
        v-if="item.to && index < items.length - 1"
        class="page-crumb__item"
        :to="item.to"
      >
        <AppIcon v-if="iconOf(item, index)" class="page-crumb__icon" :name="iconOf(item, index)" :size="13" />
        <span class="page-crumb__text">{{ item.label }}</span>
      </NuxtLink>
      <span
        v-else
        class="page-crumb__item"
        :class="{ 'page-crumb__item--current': index === items.length - 1 }"
        :aria-current="index === items.length - 1 ? 'page' : undefined"
      >
        <AppIcon v-if="iconOf(item, index)" class="page-crumb__icon" :name="iconOf(item, index)" :size="13" />
        <span class="page-crumb__text">{{ item.label }}</span>
      </span>
    </template>
  </nav>
</template>
