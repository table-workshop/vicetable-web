<template>
  <component
    :is="ad.url ? 'a' : 'div'"
    v-if="ad"
    class="pd-ad"
    :href="ad.url || undefined"
    :target="ad.url ? '_blank' : undefined"
    :rel="ad.url ? 'noopener noreferrer nofollow' : undefined"
  >
    <span class="pd-ad__media">
      <img :src="ad.img" :alt="ad.name || '站点推广'" loading="lazy" decoding="async" />
      <span class="pd-ad__tag">广告</span>
    </span>
    <span v-if="ad.intro" class="pd-ad__note">
      <span class="pd-ad__note-text">{{ ad.intro }}</span>
      <span v-if="ad.url" class="pd-ad__more">了解详情 <span aria-hidden="true">↗</span></span>
    </span>
  </component>
</template>

<script setup lang="ts">
import type { StarAd } from '~/types/starpro'
/**
 * 帖子页广告位：App `pages/forum/info.vue:287 .ads-banner`，
 * 位置在圈子入口之后、评论区之前。数据来自 `/SProAds/adsList {type:1}`。
 */
defineProps<{ ad: StarAd | null }>()
</script>
