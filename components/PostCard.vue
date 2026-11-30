<script setup lang="ts">
import type { StarPost } from '~/types/starpro'
import { postImages } from '~/utils/postMedia'
import { richToText } from '~/utils/richText'
import { formatNumber, stampDate } from '~/utils/formatApp'
import { clipText, firstGlyph } from '~/utils/text'
import { collectMentionUids } from '~/utils/mention'

const props = withDefaults(defineProps<{ post: StarPost; density?: 'list' | 'grid'; names?: Record<string, string> }>(), { density: 'list' })
const badges = useUserBadges()
const localNames = ref<Record<string, string>>({})
const resolvedNames = computed(() => ({ ...localNames.value, ...(props.names || {}) }))

async function hydrateNames() {
  const uids = collectMentionUids([props.post.text])
  if (!uids.length) return
  await badges.ensure(uids)
  localNames.value = Object.fromEntries(uids.map((id) => [String(id), badges.displayName(id)]))
}
onMounted(() => void hydrateNames())
watch(() => props.post.text, () => void hydrateNames())

const imgs = computed(() => postImages(props.post))
const mode = computed(() => (imgs.value.length >= 2 ? 'gallery' : imgs.value.length === 1 ? 'thumb' : 'plain'))
const showCover = computed(() => props.density === 'grid')
const showStrip = computed(() => props.density === 'list' && mode.value === 'gallery')
const showThumb = computed(() => props.density === 'list' && mode.value === 'thumb')
const shown = computed(() => (mode.value === 'gallery' ? imgs.value.slice(0, 3) : imgs.value.slice(0, 1)))
const sectionName = computed(() => props.post.sectionJson?.name || '')
const sectionHref = computed(() => (props.post.section ? `/section/${props.post.section}` : '/'))
const userHref = computed(() => `/user/${props.post.userJson?.uid || 0}`)
const when = computed(() => stampDate(props.post.created || props.post.modified))
const line = computed(() => richToText(props.post.text || '', resolvedNames.value))
const excerpt = computed(() => clipText(line.value, props.density === 'grid' ? 88 : 150))

</script>

<template>
  <article class="pc" :class="[`pc--${mode}`, `pc--${density}`, { 'pc--cover': showCover }]">
    <NuxtLink v-if="showCover" class="pc__cover" :class="{ 'pc__cover--blank': !imgs.length }" :to="`/post/${post.id}`">
      <img v-if="imgs.length" :src="imgs[0]" :alt="post.title" fetchpriority="high" decoding="async" />
      <span v-if="imgs.length > 1" class="pc__more">+{{ imgs.length - 1 }}</span>
    </NuxtLink>
    <NuxtLink v-if="showThumb" class="pc__thumb" :to="`/post/${post.id}`">
      <img :src="imgs[0]" :alt="post.title" fetchpriority="high" decoding="async" />
    </NuxtLink>

    <div class="pc__main">
      <NuxtLink class="pc__title" :to="`/post/${post.id}`">{{ clipText(post.title, 72) }}</NuxtLink>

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
        <NuxtLink v-for="(src, i) in shown" :key="src + i" class="pc__shot" :to="`/post/${post.id}`">
          <img :src="src" :alt="`${post.title} 第 ${i + 1} 张`" loading="lazy" />
          <span v-if="i === 2 && imgs.length > 3" class="pc__more">+{{ imgs.length - 3 }}</span>
        </NuxtLink>
      </div>

      <p v-if="excerpt" class="pc__text">{{ excerpt }}</p>
    </div>
  </article>
</template>