<template>
  <div class="pd__tip">
    <p class="pd__tip-label">打赏 {{ formatNumber(total) }}</p>
    <ul class="pd__tip-list">
      <li v-for="(r, i) in shown" :key="'r' + i">
        <img v-if="r.userJson?.avatar" :src="r.userJson.avatar" :alt="r.userJson?.name || '打赏者'" />
        <span v-else class="pd__tip-t" aria-hidden="true">{{ initialOf(r.userJson?.name) }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import type { StarRewardLog } from '~/types/starpro'
import { formatNumber } from '~/utils/formatApp'
import { firstGlyph } from '~/utils/text'

const props = defineProps<{ rewards: StarRewardLog[]; total: number }>()

/** App `pages/forum/info.vue:283` 只铺前 8 个头像 */
const shown = computed(() => props.rewards.slice(0, 8))

/** 首字母占位：大写放在数据里（样式表不再用 text-transform） */
function initialOf(name?: string): string {
  return firstGlyph(name).toUpperCase()
}
</script>
