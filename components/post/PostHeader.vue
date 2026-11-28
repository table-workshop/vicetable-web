<template>
  <header class="pd__head">
    <h1 class="pd__title">{{ post.title || '无标题' }}</h1>

    <div class="pd__byline">
      <NuxtLink class="pd__ava" :to="authorHref">
        <img v-if="post.userJson?.avatar" :src="post.userJson.avatar" :alt="post.userJson?.name || '作者'" />
        <span v-else class="pd__ava-t" aria-hidden="true">{{ initial }}</span>
      </NuxtLink>
      <NuxtLink
        class="pd__who"
        :class="{ 'is-vip': Number(post.userJson?.isvip || 0) > 0 }"
        :to="authorHref"
      >
        {{ post.userJson?.name || '用户已注销' }}
      </NuxtLink>
      <span class="pd__lv">Lv.{{ levelOf(post.userJson?.experience) }}</span>
      <span v-if="Number(post.userJson?.lvrz || post.lvrz || 0) === 1" class="pd__badge">认证</span>
      <span v-if="Number(post.isrecommend || 0) === 1" class="pd__badge pd__badge--hot">精华</span>
      <span class="pd__meta">{{ formatDate(post.created) }}</span>
      <span v-if="localOf(post.userJson?.local)" class="pd__meta">{{ localOf(post.userJson?.local) }}</span>
      <button
        v-if="!isAuthor"
        class="pill pill--quiet nowrap pd__follow"
        type="button"
        :disabled="busy"
        @click="emit('follow')"
      >
        {{ followLabel }}
      </button>
    </div>

    <figure v-if="leadImage" class="pd__cover">
      <img :src="leadImage" :alt="post.title || '帖子配图'" />
    </figure>
  </header>
</template>

<script setup lang="ts">
import type { StarPost } from '~/types/starpro'
import { formatDate, levelOf, localOf } from '~/utils/formatApp'

const props = defineProps<{
  post: StarPost
  leadImage: string
  isAuthor: boolean
  busy: boolean
  followLabel: string
}>()

const emit = defineEmits<{ follow: [] }>()

const authorHref = computed(() => `/user/${props.post.userJson?.uid || props.post.authorId || 0}`)
/** 无头像时的首字兜底，按码点取（emoji 昵称不会被截半） */
/** 首字母占位：大写放在数据里（样式表不再用 text-transform，标题级字号下会被当成标签大写） */
const initial = computed(() => (Array.from(props.post.userJson?.name || '·')[0] || '·').toUpperCase())
</script>
