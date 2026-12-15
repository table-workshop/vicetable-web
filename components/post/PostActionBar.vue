<template>
  <div class="pd__bar">
    <button
      class="pd__act pd__act--like nowrap"
      type="button"
      :class="{ 'is-on': liked, 'is-bursting': bursting }"
      :disabled="busy"
      :aria-label="likeAria"
      @click="emit('like')"
    >
      <span class="pd__act-icon">
        <AppIcon name="heart" :size="16" :filled="liked" />
        <span class="pd__burst" aria-hidden="true">
          <i class="pd__burst-ring" />
          <i
            v-for="n in 8"
            :key="n"
            class="pd__burst-spark"
            :style="{ '--burst-angle': `${(n - 1) * 45}deg` }"
          />
        </span>
      </span>
      <span class="pd__act-label">
        <span>赞</span><DawnCount v-if="likes > 0" :value="likes" />
      </span>
    </button>
    <button
      class="pd__act pd__act--mark nowrap"
      type="button"
      :class="{ 'is-on': marked, 'is-popping': markPopping }"
      :disabled="busy"
      :aria-label="markAria"
      @click="emit('mark')"
    >
      <span class="pd__act-icon"><AppIcon name="bookmark" :size="16" :filled="marked" /></span>
      <span class="pd__act-label">
        <span>藏</span><DawnCount v-if="marks > 0" :value="marks" />
      </span>
    </button>
    <button v-if="tippingOn" class="pd__act" type="button" @click="emit('reward')">
      <AppIcon name="gift" :size="16" /><span>打赏</span>
    </button>
    <button v-if="shareOn" class="pd__act" type="button" @click="emit('share')">
      <AppIcon name="share" :size="16" /><span>分享</span>
    </button>
    <NuxtLink class="pd__act" :to="`/section/${sectionId}`">
      <AppIcon name="grid" :size="16" /><span>圈子</span>
    </NuxtLink>
    <span class="pd__views"><AppIcon name="eye" :size="15" />{{ viewsText }}</span>
    <button v-if="menuCount" class="pill pill--quiet pd__admin" type="button" @click="emit('menu')">
      <AppIcon name="settings" :size="15" /><span>{{ menuLabel }}</span>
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

const bursting = ref(false)
const markPopping = ref(false)
let burstTimer: ReturnType<typeof setTimeout> | undefined
let markTimer: ReturnType<typeof setTimeout> | undefined

const likeAria = computed(() => (
  props.liked
    ? `已赞，共 ${formatNumber(props.likes)} 人`
    : `赞，共 ${formatNumber(props.likes)} 人`
))
const markAria = computed(() => (
  props.marked
    ? `已收藏，共 ${formatNumber(props.marks)} 人`
    : `收藏，共 ${formatNumber(props.marks)} 人`
))
const viewsText = computed(() => `${formatNumber(props.views)} 次浏览`)
/** 有管理项时照 App 习惯显示条数；只有举报 / 编辑时是普通用户的「更多」 */
const menuLabel = computed(() => (props.adminCount > 0 ? `管理 ${props.adminCount}` : '更多'))

function pulseLike() {
  if (burstTimer) clearTimeout(burstTimer)
  bursting.value = false
  requestAnimationFrame(() => {
    bursting.value = true
    burstTimer = setTimeout(() => { bursting.value = false }, 720)
  })
}

function pulseMark() {
  if (markTimer) clearTimeout(markTimer)
  markPopping.value = false
  requestAnimationFrame(() => {
    markPopping.value = true
    markTimer = setTimeout(() => { markPopping.value = false }, 520)
  })
}

watch(() => props.likes, (to, from) => {
  if (Number(to) > Number(from || 0)) pulseLike()
})
watch(() => props.marked, (to, from) => {
  if (to && !from) pulseMark()
})

onBeforeUnmount(() => {
  if (burstTimer) clearTimeout(burstTimer)
  if (markTimer) clearTimeout(markTimer)
})
</script>
