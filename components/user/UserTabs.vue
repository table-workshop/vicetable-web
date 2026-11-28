<script setup lang="ts">
import type { UserTab, UserTabRow } from '~/composables/useUserSpace'

defineProps<{ tabs: UserTabRow[]; active: UserTab }>()
const emit = defineEmits<{ pick: [key: UserTab] }>()
</script>

<template>
  <section class="us-tabs">
    <h2 class="us-h">TA 的内容</h2>
    <div class="us-tabs__bar" role="tablist">
      <button
        v-for="t in tabs"
        :key="t.key"
        class="us-tab nowrap"
        :class="{ 'is-on': active === t.key }"
        type="button"
        role="tab"
        :aria-selected="active === t.key"
        @click="emit('pick', t.key)"
      >
        {{ t.label }}
      </button>
    </div>
  </section>
</template>
