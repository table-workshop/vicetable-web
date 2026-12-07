<template>
  <header class="pd__head" :class="{ 'pd__head--essence': isEssence }">
    <h1 class="pd__title">{{ post.title || '无标题' }}</h1>
    <img
      v-if="isEssence"
      class="pd__essence"
      src="/app/badges/essence.gif"
      alt="精华"
      title="精华帖"
      width="148"
      height="88"
      draggable="false"
    />

    <div class="pd__byline">
      <NuxtLink class="pd__ava" :to="authorHref">
        <img v-if="post.userJson?.avatar" :src="post.userJson.avatar" :alt="post.userJson?.name || '作者'" />
        <span v-else class="pd__ava-t" aria-hidden="true">{{ initial }}</span>
        <UserVerifyBadge v-if="verified" :verified-name="verifiedName" />
      </NuxtLink>
      <NuxtLink
        class="pd__who"
        :class="{ 'is-vip': Number(post.userJson?.isvip || 0) > 0 }"
        :to="authorHref"
      >
        {{ post.userJson?.name || '用户已注销' }}
      </NuxtLink>
      <UserBadges :level="level" :vip="post.userJson?.isvip" />
      <span class="pd__meta">{{ formatDate(post.created) }}</span>
      <span v-if="localOf(post.userJson?.local)" class="pd__meta">{{ localOf(post.userJson?.local) }}</span>
      <button
        v-if="!isAuthor"
        class="pill pill--quiet nowrap pd__follow"
        type="button"
        :disabled="busy"
        @click="emit('follow')"
      >
        <AppIcon :name="followLabel.includes('已') ? 'check' : 'plus'" :size="14" />
        {{ followLabel }}
      </button>
    </div>

    <figure v-if="video" class="pd__video">
      <video
        controls
        preload="metadata"
        playsinline
        :src="video.src"
        :poster="video.poster || undefined"
      ></video>
    </figure>

    <figure v-else-if="leadImage" class="pd__cover">
      <img
        :src="leadImage"
        :alt="post.title || '帖子配图'"
        class="pd__previewable"
        @click="previewLead"
      />
    </figure>
  </header>
</template>

<script setup lang="ts">
import type { StarPost } from '~/types/starpro'
import type { PostVideo } from '~/utils/postView'
import { formatDate, levelOf, localOf } from '~/utils/formatApp'
import { initialUpper } from '~/utils/text'

const props = defineProps<{
  post: StarPost
  leadImage: string
  video?: PostVideo | null
  isAuthor: boolean
  busy: boolean
  followLabel: string
}>()

const emit = defineEmits<{ follow: [] }>()
const { open: openPreview } = useImagePreview()

function previewLead() {
  if (props.leadImage) openPreview([{ src: props.leadImage, alt: props.post.title || '帖子配图' }])
}

const authorHref = computed(() => `/user/${props.post.userJson?.uid || props.post.authorId || 0}?from=post`)
const isEssence = computed(() => Number(props.post.isrecommend || 0) === 1)
/** 首字母占位：大写放在数据里（样式表不再用 text-transform，标题级字号下会被当成标签大写） */
const initial = computed(() => initialUpper(props.post.userJson?.name))
const level = computed(() => levelOf(props.post.userJson?.experience))
const badges = useUserBadges()
const authorUid = computed(() => Number(props.post.userJson?.uid || props.post.authorId || 0))
const verified = computed(() => {
  const direct = Number(props.post.userJson?.lvrz || props.post.lvrz || 0)
  return direct === 1 || Number(badges.info(authorUid.value)?.lvrz || 0) === 1
})
const verifiedName = computed(() => props.post.userJson?.lvrzName || badges.info(authorUid.value)?.lvrzName || '')
onMounted(() => {
  if (authorUid.value) void badges.ensure([authorUid.value])
})
</script>
