<script setup lang="ts">
import type { StarSpace } from '~/types/starpro'
import { formatDate, formatNumber } from '~/utils/formatApp'
import { cutText, renderRich } from '~/utils/richText'

const props = defineProps<{ item: StarSpace }>()

const html = computed(() =>
  renderRich(props.item.text || '', { isComment: false, isVip: false, isAuthor: false, purview: 0 })
)
const pics = computed(() => {
  const raw = String(props.item.pic || '')
  if (!raw) return [] as string[]
  return raw.split('||').map((s) => s.trim()).filter(Boolean)
})
const shown = computed(() => pics.value.slice(0, 9))
const restNum = computed(() => Math.max(0, pics.value.length - 9))
const when = computed(() => formatDate(props.item.created))
const fwd = computed(() => {
  if (Number(props.item.type || 0) !== 2) return null
  const f = props.item.forwardJson
  if (!f || !f.id) return { gone: true, name: '', text: '该动态已被删除！' }
  return { gone: false, name: f.username || 'TA', text: cutText(f.text, 120) }
})
const counts = computed(() => [
  { key: 'fwd', label: '转发', value: formatNumber(props.item.forward) },
  { key: 'reply', label: '评论', value: formatNumber(props.item.reply) },
  { key: 'like', label: '赞', value: formatNumber(props.item.likes) }
])
const onlyMe = computed(() => Number(props.item.onlyMe || 0) === 1)
</script>

<template>
  <article class="us-space">
    <p v-if="onlyMe" class="us-space__private">仅自己可见</p>
    <p class="us-space__text" v-html="html" />
    <div v-if="shown.length" class="us-space__pics" :class="`us-space__pics--${Math.min(shown.length, 9)}`">
      <div v-for="(src, i) in shown" :key="src + i" class="us-space__pic">
        <img :src="src" alt="动态配图" :loading="i === 0 ? undefined : 'lazy'" :fetchpriority="i === 0 ? 'high' : undefined" decoding="async" />
        <span v-if="i === 8 && restNum > 0" class="us-space__more">+{{ restNum }}</span>
      </div>
    </div>
    <blockquote v-if="fwd" class="us-space__fwd">
      <p class="us-space__fwd-who">@{{ fwd.name }}</p>
      <p class="us-space__fwd-text">{{ fwd.text }}</p>
    </blockquote>
    <p class="us-space__foot">
      <span>{{ when }}</span>
      <span v-for="c in counts" :key="c.key">{{ c.label }} {{ c.value }}</span>
    </p>
  </article>
</template>
