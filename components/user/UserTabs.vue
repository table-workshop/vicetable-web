<script setup lang="ts">
import type { UserTab, UserTabRow } from '~/composables/useUserSpace'

defineProps<{ tabs: UserTabRow[]; active: UserTab; loading?: boolean }>()
const emit = defineEmits<{ pick: [key: UserTab] }>()
</script>

<template>
  <section class="up-tabs" aria-label="用户内容">
    <div class="up-tabs__left">
      <div class="up-tabs__bar" role="tablist">
        <button
          v-for="t in tabs"
          :key="t.key"
          class="up-tab"
          :class="{ 'is-on': active === t.key }"
          type="button"
          role="tab"
          :aria-selected="active === t.key"
          @click="emit('pick', t.key)"
        >
          <span>{{ t.label }}</span>
          <b>{{ t.count }}</b>
        </button>
      </div>
      <ListLoading v-if="loading" />
    </div>
    <p class="up-tabs__hint">按发布时间浏览</p>
  </section>
</template>
