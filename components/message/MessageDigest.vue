<template>
  <ul class="msg__digest">
    <li v-for="item in items" :key="item.key" class="msg-cell">
      <span class="msg-cell__num">{{ item.count > 99 ? '99+' : item.count }}</span>
      <span class="msg-cell__k">{{ item.label }}</span>
      <span class="msg-cell__hint">{{ item.hint }}</span>
      <span class="msg-soon">待开放</span>
    </li>
  </ul>
</template>

<script setup lang="ts">
/**
 * 消息面板顶部的三格数字：新增关注 / 互动消息 / 资产消息（对齐 App `msg.vue` 的 `.inbox-sort`）。
 * 三个入口点进去都是新页面，按「需要新增页面的暂时不做」统一标「待开放」。
 */
export interface DigestItem {
  key: string
  label: string
  hint: string
  count: number
}

defineProps<{ items: DigestItem[] }>()
</script>
