<template>
  <div class="pd__panel">
    <button
      v-if="flags.showRecommend"
      class="pd__panel-btn"
      type="button"
      :disabled="busy"
      @click="emit('recommend')"
    >
      {{ recommendLabel }}
    </button>
    <button
      v-if="flags.showSectionTop"
      class="pd__panel-btn"
      type="button"
      :disabled="busy"
      @click="emit('sectionTop')"
    >
      {{ sectionTopLabel }}
    </button>
    <button
      v-if="flags.showGlobalTop"
      class="pd__panel-btn"
      type="button"
      :disabled="busy"
      @click="emit('globalTop')"
    >
      {{ globalTopLabel }}
    </button>
    <button
      v-if="flags.showSwiper"
      class="pd__panel-btn"
      type="button"
      :disabled="busy"
      @click="emit('swiper')"
    >
      {{ swiperLabel }}
    </button>
    <button v-if="flags.showLock" class="pd__panel-btn" type="button" :disabled="busy" @click="emit('lock')">
      {{ lockLabel }}
    </button>
    <button
      v-if="flags.showDelete"
      class="pd__panel-btn pd__panel-btn--danger"
      type="button"
      :disabled="busy"
      @click="emit('remove')"
    >
      删除帖子
    </button>
  </div>
</template>

<script setup lang="ts">
import type { buildPostActionFlags } from '~/utils/postPermissions'

const props = defineProps<{
  flags: ReturnType<typeof buildPostActionFlags>
  isrecommend: number
  isTop: number
  isswiper: number
  status: number
  busy: boolean
}>()

const emit = defineEmits<{
  recommend: []
  sectionTop: []
  globalTop: []
  swiper: []
  lock: []
  remove: []
}>()

const recommendLabel = computed(() => (props.isrecommend === 1 ? '取消加精' : '帖子加精'))
const sectionTopLabel = computed(() => (props.isTop === 1 ? '取消板块置顶' : '板块置顶'))
const globalTopLabel = computed(() => (props.isTop === 2 ? '取消全局置顶' : '全局置顶'))
const swiperLabel = computed(() => (props.isswiper === 1 ? '取消轮播' : '设为轮播'))
const lockLabel = computed(() => (props.status === 2 ? '解除锁定' : '锁定帖子'))
</script>
