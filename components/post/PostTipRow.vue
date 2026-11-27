<template>
  <div class="pd__tip">
    <p class="pd__tip-label">打赏 {{ formatNumber(total) }}</p>
    <ul class="pd__tip-list">
      <li v-for="(r, i) in shown" :key="'r' + i">
        <img :src="r.userJson?.avatar || undefined" :alt="r.userJson?.name || '打赏者'" />
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import type { StarRewardLog } from '~/types/starpro'
import { formatNumber } from '~/utils/formatApp'

const props = defineProps<{ rewards: StarRewardLog[]; total: number }>()

/** App `pages/forum/info.vue:283` 只铺前 8 个头像 */
const shown = computed(() => props.rewards.slice(0, 8))
</script>
