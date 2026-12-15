<template>
  <section class="up-tabs" aria-label="用户内容">
    <div class="up-tabs__left">
      <DawnPillTabs
        class="up-tabs__bar"
        :items="tabItems"
        :active="active"
        label="用户内容"
        @pick="pickTab"
      />
      <ListLoading v-if="loading" />
    </div>
    <p class="up-tabs__hint">按发布时间浏览</p>
  </section>
</template>

<script setup lang="ts">
import type { UserTab, UserTabRow } from '~/composables/useUserSpace'

const props = defineProps<{ tabs: UserTabRow[]; active: UserTab; loading?: boolean }>()
const emit = defineEmits<{ pick: [key: UserTab] }>()

const tabItems = computed(() => props.tabs.map((tab) => ({
  key: tab.key as string,
  label: tab.label,
  count: tab.count
})))

function pickTab(key: string) {
  const tab = props.tabs.find((item) => item.key === key)
  if (tab) emit('pick', tab.key)
}
</script>
