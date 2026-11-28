<script setup lang="ts">
/**
 * 会话头像：详情页头（48px）与消息行（36px）共用。
 * 图片挂了就换成首字块，不把破图 `<img>` 留在页面上。
 */
const props = defineProps<{
  avatar: string
  initial: string
  name: string
  /** 消息行用 36px，页头用 48px */
  small?: boolean
}>()

const broken = ref(false)
const face = computed(() => (broken.value ? '' : props.avatar))
watch(() => props.avatar, () => {
  broken.value = false
})
</script>

<template>
  <span class="ct-face" :class="{ 'ct-face--sm': small }">
    <img
      v-if="face"
      :src="face"
      :alt="name"
      :width="small ? 36 : 48"
      :height="small ? 36 : 48"
      fetchpriority="high"
      @error="broken = true"
    />
    <span v-else class="ct-face__initial">{{ initial }}</span>
  </span>
</template>