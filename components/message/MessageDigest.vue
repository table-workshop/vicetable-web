<template>
  <ul class="msg__digest">
    <li v-for="item in items" :key="item.key" class="msg-cell">
      <NuxtLink class="msg-cell__link" :to="item.to">
        <span class="msg-cell__num">{{ item.count > 99 ? '99+' : item.count }}</span>
        <span class="msg-cell__k">{{ item.label }}</span>
        <span class="msg-cell__hint">{{ item.hint }}</span>
      </NuxtLink>
    </li>
  </ul>
</template>

<script setup lang="ts">
/**
 * 消息面板顶部的三格数字：新增关注 / 互动消息 / 资产消息（对齐 App `msg.vue` 的 `.inbox-sort`）。
 * 三格分别进：新增关注 → /me/fans，互动 → /messages/inbox?type=interaction，资产 → 同页 ?type=finance。
 */
interface DigestItem {
  key: string
  label: string
  hint: string
  count: number
  to: string
}

defineProps<{ items: DigestItem[] }>()
</script>