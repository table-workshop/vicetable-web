<template>
  <div class="pd__bar">
    <button class="pd__act nowrap" type="button" :class="{ 'is-on': liked }" :disabled="busy" @click="emit('like')">
      <span>{{ likeLabel }}</span>
    </button>
    <button class="pd__act nowrap" type="button" :class="{ 'is-on': marked }" :disabled="busy" @click="emit('mark')">
      <span>{{ markLabel }}</span>
    </button>
    <button v-if="tippingOn" class="pd__act" type="button" @click="emit('reward')">打赏</button>
    <button v-if="shareOn" class="pd__act" type="button" @click="emit('share')">分享</button>
    <NuxtLink class="pd__act" :to="`/section/${sectionId}`">圈子</NuxtLink>
    <span class="pd__views">{{ viewsText }}</span>
    <button v-if="menuCount" class="pill pill--quiet pd__admin" type="button" @click="emit('menu')">
      {{ menuLabel }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { formatNumber } from '~/utils/formatApp'

const props = defineProps<{
  liked: boolean
  marked: boolean
  likes: number
  marks: number
  tippingOn: boolean
  shareOn: boolean
  sectionId: number
  views: number
  menuCount: number
  adminCount: number
  busy: boolean
}>()

const emit = defineEmits<{
  like: []
  mark: []
  reward: []
  share: []
  menu: []
}>()

const likeLabel = computed(() => (props.likes > 0 ? `赞 ${formatNumber(props.likes)}` : '赞'))
const markLabel = computed(() => (props.marks > 0 ? `藏 ${formatNumber(props.marks)}` : '藏'))
const viewsText = computed(() => `${formatNumber(props.views)} 次浏览`)
/** 有管理项时照 App 习惯显示条数；只有举报 / 编辑时是普通用户的「更多」 */
const menuLabel = computed(() => (props.adminCount > 0 ? `管理 ${props.adminCount}` : '更多'))
</script>
