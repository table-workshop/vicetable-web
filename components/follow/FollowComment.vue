<script setup lang="ts">
import type { FollowCommentItem } from '~/types/follow'
import {
  commentHtml,
  commentPics,
  hasParent,
  parentHtml,
  parentName,
  parentPics
} from '~/utils/comment'

const props = defineProps<{
  item: FollowCommentItem
  names: Record<string, string>
  origin: 'follow' | 'follow-me'
}>()

const comment = computed(() => props.item.comment)
const title = computed(() => String(comment.value.postJson?.title || '主题'))
const postId = computed(() => Number(comment.value.forumid || comment.value.postJson?.id || 0))
const href = computed(() => (postId.value ? `/post/${postId.value}?from=${props.origin}#pc-${comment.value.id}` : '/'))
const action = computed(() => (hasParent(comment.value) ? '回复了评论' : '评论了主题'))
const { open: openPreview } = useImagePreview()
function previewPics(images: string[], index: number) {
  openPreview(images, index)
}

const html = computed(() => commentHtml(comment.value, props.names))
const pics = computed(() => commentPics(comment.value))
const quote = computed(() => hasParent(comment.value))
const quoteHtml = computed(() => parentHtml(comment.value, props.names))
const quotePics = computed(() => parentPics(comment.value))
</script>

<template>
  <div class="ff-comment-wrap">
    <FollowActor :actor="item.actor" :action="action" :created="item.created" :origin="origin" />

    <div class="ff-comment">
      <p class="ff-comment__context">
        在
        <NuxtLink :to="href">《{{ title }}》</NuxtLink>
        <template v-if="quote">中回复了 {{ parentName(comment) }}</template>
      </p>

      <blockquote v-if="quote && (quoteHtml || quotePics.length)" class="ff-comment__quote">
        <div v-if="quoteHtml" v-html="quoteHtml" />
        <div v-if="quotePics.length" class="ff-comment__pics">
          <a v-for="(src, i) in quotePics" :key="`q-${i}`" :href="src" target="_blank" rel="noopener noreferrer nofollow" @click.prevent="previewPics(quotePics, i)">
            <img :src="src" :alt="`上一层配图 ${i + 1}`" loading="lazy" decoding="async">
          </a>
        </div>
      </blockquote>

      <div v-if="html" class="ff-comment__text" v-html="html" />
      <div v-if="pics.length" class="ff-comment__pics">
        <a v-for="(src, i) in pics" :key="`p-${i}`" :href="src" target="_blank" rel="noopener noreferrer nofollow" @click.prevent="previewPics(pics, i)">
          <img :src="src" :alt="`评论配图 ${i + 1}`" loading="lazy" decoding="async">
        </a>
      </div>

      <NuxtLink class="ff-comment__open" :to="href">查看原帖 <AppIcon name="chevron" :size="13" /></NuxtLink>
    </div>
  </div>
</template>
