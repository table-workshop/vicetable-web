<script setup lang="ts">
import type { StarPost } from '~/types/starpro'
import { postImages } from '~/composables/usePostMedia'

const props = withDefaults(defineProps<{ post: StarPost; density?: 'list' | 'grid' }>(), { density: 'list' })

const imgs = computed(() => postImages(props.post))
const mode = computed(() => (imgs.value.length >= 2 ? 'gallery' : imgs.value.length === 1 ? 'thumb' : 'plain'))
const showStrip = computed(() => mode.value === 'gallery')
const shown = computed(() => (mode.value === 'gallery' ? imgs.value.slice(0, 3) : imgs.value.slice(0, 1)))
const sectionName = computed(() => props.post.sectionJson?.name || '')
const sectionHref = computed(() => (props.post.section ? `/section/${props.post.section}` : '/'))
const userHref = computed(() => `/user/${props.post.userJson?.uid || 0}`)
const when = computed(() => stamp(props.post.created || props.post.modified))
const line = computed(() => plain(props.post.text || ''))
const excerpt = computed(() => cut(line.value, props.density === 'grid' ? 88 : 150))

function plain(html: string) {
  return html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
}

function cut(text: string, n: number) {
  return text.length > n ? text.slice(0, n).trimEnd() + '…' : text
}

function stamp(ts?: number) {
  if (!ts) return ''
  const d = new Date(ts * 1000)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Shanghai' })
    .format(d)
    .replace(/\//g, '-')
}

function num(v?: number) {
  const n = Number(v || 0)
  if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + 'w'
  return String(n)
}
</script>

<template>
  <article class="pc" :class="[`pc--${mode}`, `pc--${density}`]">
    <a v-if="mode === 'thumb'" class="pc__thumb" :href="`/post/${post.id}`">
      <img :src="imgs[0]" :alt="post.title" fetchpriority="high" decoding="async" />
    </a>

    <div class="pc__main">
      <a class="pc__title" :href="`/post/${post.id}`">{{ cut(post.title, 72) }}</a>

      <p class="pc__meta">
        <a class="pc__who" :href="userHref">
          <img v-if="post.userJson?.avatar" class="pc__ava" :src="post.userJson.avatar" :alt="post.userJson?.name || '作者头像'" loading="lazy" />
          <span v-else class="pc__ava pc__ava--txt">{{ (post.userJson?.name || '匿').slice(0, 1) }}</span>
          <b>{{ post.userJson?.name || '匿名' }}</b>
        </a>
        <span class="pc__sep">/</span>
        <a class="pc__sec" :href="sectionHref">{{ sectionName }}</a>
        <span class="pc__sep">/</span>
        <span>{{ when }}</span>
        <span class="pc__sep">/</span>
        <span>{{ num(post.views) }} 阅读</span>
        <span class="pc__sep">/</span>
        <span>{{ num(post.likes) }} 赞</span>
      </p>

      <div v-if="showStrip" class="pc__strip">
        <a v-for="(src, i) in shown" :key="src + i" class="pc__shot" :href="`/post/${post.id}`">
          <img :src="src" :alt="`${post.title} 第 ${i + 1} 张`" loading="lazy" />
          <span v-if="i === 2 && imgs.length > 3" class="pc__more">+{{ imgs.length - 3 }}</span>
        </a>
      </div>

      <p v-if="excerpt" class="pc__text">{{ excerpt }}</p>
    </div>
  </article>
</template>