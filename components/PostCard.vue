<script setup lang="ts">
import type { StarPost } from '~/types/starpro'
import { postImages } from '~/utils/postMedia'
import { richToText } from '~/utils/richText'
import { formatNumber, stampDate } from '~/utils/formatApp'
import { clipText, firstGlyph } from '~/utils/text'

const props = withDefaults(defineProps<{ post: StarPost; density?: 'list' | 'grid'; names?: Record<string, string>; origin?: string }>(), { density: 'list' })

const imgs = computed(() => postImages(props.post))
const mode = computed(() => (imgs.value.length >= 2 ? 'gallery' : imgs.value.length === 1 ? 'thumb' : 'plain'))
const showCover = computed(() => props.density === 'grid')
const showStrip = computed(() => props.density === 'list' && mode.value === 'gallery')
const showThumb = computed(() => props.density === 'list' && mode.value === 'thumb')
const shown = computed(() => (mode.value === 'gallery' ? imgs.value.slice(0, 3) : imgs.value.slice(0, 1)))
const postHref = computed(() => `/post/${props.post.id}${props.origin ? `?from=${props.origin}` : ''}`)
const sectionName = computed(() => props.post.sectionJson?.name || '')
const sectionHref = computed(() => (props.post.section ? `/section/${props.post.section}` : '/'))
/** 作者名沿用卡片的来源，别把用户页、搜索页的入口都记成帖子详情。 */
const userHref = computed(() => {
  const uid = props.post.userJson?.uid || 0
  const from = props.origin === 'user'
    ? 'user'
    : props.origin === 'search'
      ? 'search'
      : props.origin === 'follow' || props.origin === 'follow-me' || props.origin === 'me-follows'
        ? props.origin
        : props.origin === 'me-posts'
          ? 'me'
          : 'post'
  return `/user/${uid}?from=${from}`
})
const when = computed(() => stampDate(props.post.created || props.post.modified))
const line = computed(() => richToText(props.post.text || '', props.names || {}))
const excerpt = computed(() => clipText(line.value, props.density === 'grid' ? 88 : 150))
const isEssence = computed(() => Number(props.post.isrecommend || 0) === 1)
</script>

<template>
  <article class="pc" :class="[`pc--${mode}`, `pc--${density}`, { 'pc--cover': showCover }]">
    <NuxtLink v-if="showCover" class="pc__cover" :class="{ 'pc__cover--blank': !imgs.length }" :to="postHref">
      <DawnImage v-if="imgs.length" :src="imgs[0]" :alt="post.title" fetchpriority="high" decoding="async" />
      <span v-if="imgs.length > 1" class="pc__more">+{{ imgs.length - 1 }}</span>
    </NuxtLink>
    <NuxtLink v-if="showThumb" class="pc__thumb" :to="postHref">
      <DawnImage :src="imgs[0]" :alt="post.title" fetchpriority="high" decoding="async" />
    </NuxtLink>

    <div class="pc__main">
      <div class="pc__titlerow">
        <NuxtLink class="pc__title" :to="postHref">{{ clipText(post.title, 72) }}</NuxtLink>
        <span v-if="isEssence" class="pc__essence" title="精选" aria-label="精选">精</span>
      </div>

      <p class="pc__meta">
        <NuxtLink class="pc__who" :to="userHref">
          <img v-if="post.userJson?.avatar" class="pc__ava" :src="post.userJson.avatar" :alt="post.userJson?.name || '作者头像'" loading="lazy" />
          <span v-else class="pc__ava pc__ava--txt">{{ firstGlyph(post.userJson?.name, '匿') }}</span>
          <b>{{ post.userJson?.name || '匿名' }}</b>
        </NuxtLink>
        <span class="pc__sep">/</span>
        <NuxtLink class="pc__sec" :to="sectionHref">{{ sectionName }}</NuxtLink>
        <span class="pc__sep">/</span>
        <span>{{ when }}</span>
        <span class="pc__sep">/</span>
        <span>{{ formatNumber(post.views) }} 阅读</span>
        <span class="pc__sep">/</span>
        <span>{{ formatNumber(post.likes) }} 赞</span>
      </p>

      <div v-if="showStrip" class="pc__strip">
        <NuxtLink v-for="(src, i) in shown" :key="src + i" class="pc__shot" :to="postHref">
          <DawnImage :src="src" :alt="`${post.title} 第 ${i + 1} 张`" loading="lazy" />
          <span v-if="i === 2 && imgs.length > 3" class="pc__more">+{{ imgs.length - 3 }}</span>
        </NuxtLink>
      </div>

      <p v-if="excerpt" class="pc__text">{{ excerpt }}</p>
    </div>
  </article>
</template>
