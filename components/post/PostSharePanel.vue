<template>
  <div class="pd__panel pd__share">
    <button class="pd__panel-btn nowrap" type="button" @click="emit('copy')">复制帖子链接</button>
    <a
      class="pd__panel-btn"
      :href="`https://service.weibo.com/share/share.php?url=${encodeURIComponent(shareUrl)}&title=${encodeURIComponent(title)}`"
      target="_blank"
      rel="noopener noreferrer nofollow"
    >
      分享到微博
    </a>
  </div>
</template>

<script setup lang="ts">
defineProps<{ shareUrl: string; title: string }>()
const emit = defineEmits<{ copy: [] }>()
</script>
