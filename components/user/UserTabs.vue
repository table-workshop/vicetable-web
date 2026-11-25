<script setup lang="ts">
import type { UserTab, UserTabRow } from '~/composables/useUserSpace'

const props = defineProps<{ tabs: UserTabRow[]; active: UserTab }>()
const emit = defineEmits<{ pick: [key: UserTab] }>()

const rows = computed(() => props.tabs)
</script>

<template>
  <section class="us-tabs">
    <h2 class="us-h">TA 的内容</h2>
    <div class="us-tabs__bar" role="tablist">
      <span v-for="t in rows" :key="t.key" class="us-tabcell">
        <button
          class="us-tab nowrap"
          :class="{ 'is-on': active === t.key }"
          type="button"
          role="tab"
          :aria-selected="active === t.key"
          @click="emit('pick', t.key)"
        >
          {{ t.label }}
        </button>
        <span class="us-tab__num">{{ t.count }}</span>
      </span>
    </div>
  </section>
</template>
