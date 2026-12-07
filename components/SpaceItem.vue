<script setup lang="ts">
import type { StarSpace } from '~/types/starpro'
import { formatDate, formatNumber, localOf } from '~/utils/formatApp'
import { renderRich } from '~/utils/richText'
import { clipText } from '~/utils/text'
import { spaceForwardMedia, spaceImagePics, spaceVideo } from '~/utils/spaceMedia'

const props = defineProps<{ item: StarSpace; names?: Record<string, string>; origin?: string }>()

const kind = computed(() => Number(props.item.type || 0))
const spaceHref = (id: number) => `/space/${id}${props.origin ? `?from=${props.origin}` : ''}`
const href = computed(() => spaceHref(Number(props.item.id)))
const html = computed(() =>
  renderRich(props.item.text || '', { isComment: false, isVip: false, isAuthor: false, purview: 0, names: props.names || {} })
)
/** type=4 的 pic 是 `视频___封面`，不能当图片切 */
const pics = computed(() => (kind.value === 0 ? spaceImagePics(kind.value, props.item.pic) : []))
const shown = computed(() => pics.value.slice(0, 9))
const restNum = computed(() => Math.max(0, pics.value.length - 9))
const video = computed(() => (kind.value === 4 ? spaceVideo(props.item) : { url: '', poster: '' }))
const when = computed(() => formatDate(props.item.created))
const fwd = computed(() => {
  if (kind.value !== 2) return null
  const f = props.item.forwardJson
  if (!f || !Number(f.id)) {
    return { gone: true, id: 0, name: '', text: '', pics: [] as string[], video: '', poster: '' }
  }
  const media = spaceForwardMedia(f)
  return {
    gone: false,
    id: Number(f.id),
    name: props.names?.[String(f.uid || 0)] || f.username || 'TA',
    text: renderRich(clipText(f.text, 120), { isComment: false, isVip: false, isAuthor: false, purview: 0, names: props.names || {} }),
    pics: media.pics.slice(0, 9),
    video: media.video,
    poster: media.poster
  }
})
const counts = computed(() => [
  { key: 'fwd', label: '转发', icon: 'share', value: formatNumber(props.item.forward) },
  { key: 'reply', label: '评论', icon: 'comment', value: formatNumber(props.item.reply) },
  { key: 'like', label: '赞', icon: 'heart', value: formatNumber(props.item.likes) }
])
const onlyMe = computed(() => Number(props.item.onlyMe || 0) === 1)
const land = computed(() => localOf(props.item.userJson?.local))

function openSpace(ev: MouseEvent | KeyboardEvent) {
  if ((ev.target as HTMLElement).closest('a')) return
  navigateTo(href.value)
}

function openForward(ev: MouseEvent | KeyboardEvent) {
  if ((ev.target as HTMLElement).closest('a')) return
  const id = fwd.value?.id
  if (id) navigateTo(spaceHref(id))
}

const { open: openPreview } = useImagePreview()
function previewPics(images: string[], index: number) {
  openPreview(images, index)
}
</script>

<template>
  <article class="us-space">
    <p v-if="onlyMe" class="us-space__private">[私密]</p>

    <div class="us-space__body" role="link" tabindex="0" @click="openSpace" @keydown.enter.prevent="openSpace">
      <p class="us-space__text" v-html="html" />
      <div v-if="shown.length" class="us-space__pics" :class="`us-space__pics--${Math.min(shown.length, 9)}`">
        <div v-for="(src, i) in shown" :key="src + i" class="us-space__pic">
          <img :src="src" alt="动态配图" :loading="i === 0 ? undefined : 'lazy'" :fetchpriority="i === 0 ? 'high' : undefined" decoding="async" @click.stop="previewPics(pics, i)" />
          <span v-if="i === 8 && restNum > 0" class="us-space__more">+{{ restNum }}</span>
        </div>
      </div>
    </div>

    <div v-if="video.url" class="us-space__video">
      <video :src="video.url" :poster="video.poster || undefined" controls preload="metadata" playsinline />
    </div>

    <div v-if="fwd" class="us-space__fwd">
      <template v-if="fwd.gone">
        <p class="us-space__fwd-text">该动态已被删除！</p>
      </template>
      <template v-else>
        <div class="us-space__fwd-link" role="link" tabindex="0" @click="openForward" @keydown.enter.prevent="openForward">
          <p class="us-space__fwd-who">@{{ fwd.name }}：</p>
          <p class="us-space__fwd-text" v-html="fwd.text" />
          <div v-if="fwd.pics.length" class="us-space__fwd-pics" :class="`us-space__fwd-pics--${Math.min(fwd.pics.length, 9)}`">
            <img v-for="(src, i) in fwd.pics" :key="src + i" :src="src" alt="转发配图" loading="lazy" decoding="async" @click.stop="previewPics(fwd.pics, i)" />
          </div>
        </div>
        <video
          v-if="fwd.video"
          class="us-space__fwd-video"
          :src="fwd.video"
          :poster="fwd.poster || undefined"
          controls
          preload="metadata"
          playsinline
        />
      </template>
    </div>

    <p class="us-space__foot">
      <span class="us-space__date">{{ when }}</span>
      <span v-if="land">{{ land }}</span>
      <span v-for="c in counts" :key="c.key" class="us-space__stat" :aria-label="`${c.label} ${c.value}`">
        <AppIcon :name="c.icon" :size="13" />
        <span>{{ c.value }}</span>
      </span>
    </p>
  </article>
</template>
