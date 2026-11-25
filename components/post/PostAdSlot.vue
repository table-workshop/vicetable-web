<template>
  <a
    v-if="ad"
    class="pd-ad"
    :href="ad.url || '#'"
    target="_blank"
    rel="noopener noreferrer nofollow"
  >
    <img :src="ad.img" :alt="ad.name || '站点推广'" />
    <span v-if="ad.intro" class="pd-ad__note">{{ ad.intro }}</span>
  </a>
</template>

<script setup lang="ts">
import type { StarAd } from '~/types/starpro'
/**
 * 帖子页广告位：App `pages/forum/info.vue:287 .ads-banner`，
 * 位置在圈子入口之后、评论区之前。数据来自 `/SProAds/adsList {type:1}`。
 */
defineProps<{ ad: StarAd | null }>()
</script>
