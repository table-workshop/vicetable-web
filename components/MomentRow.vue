<script setup lang="ts">
/** 我的动态的一行：对齐 App `pages/space/mySpace.vue` 的 type 0–5 分支与底部「删除」。 */
import type { StarSpace } from '~/types/starpro'
import { formatDate } from '~/utils/formatApp'
import { cutText, renderRich } from '~/utils/richText'
import { clipText } from '~/utils/text'
import { userDisplayNameOr } from '~/utils/mention'
import { spaceForwardMedia, spaceImagePics, spaceVideo } from '~/utils/spaceMedia'

const props = defineProps<{ item: StarSpace; busy?: boolean; names?: Record<string, string>; origin?: 'me-moments' }>()
const emit = defineEmits<{ remove: [] }>()

const { currencyName } = useAppInfo()

const kind = computed(() => Number(props.item.type || 0))
const spaceHref = (id: number) => `/space/${id}${props.origin ? `?from=${props.origin}` : ''}`
const html = computed(() =>
  renderRich(props.item.text || '', {
    isComment: false,
    isVip: false,
    isAuthor: false,
    purview: 0,
    names: props.names || {}
  })
)
const pics = computed(() => {
  if (kind.value !== 0) return []
  const list = props.item.picList?.length ? props.item.picList : spaceImagePics(kind.value, props.item.pic)
  return list.slice(0, 9)
})
const when = computed(() => formatDate(props.item.created))
const video = computed(() => (kind.value === 4 ? spaceVideo(props.item) : { url: '', poster: '' }))

const forward = computed(() => {
  if (kind.value !== 2) return null
  const f = props.item.forwardJson
  if (!f || !Number(f.id)) return { gone: true, name: '', text: '', pics: [] as string[], video: '', poster: '' }
  const media = spaceForwardMedia(f)
  const uid = Number(f.uid || 0)
  const name = props.names?.[String(uid)] || f.username || 'TA'
  return {
    gone: false,
    name: userDisplayNameOr({ uid, name }, name),
    text: renderRich(clipText(f.text, 120), {
      isComment: false,
      isVip: false,
      isAuthor: false,
      purview: 0,
      names: props.names || {}
    }),
    pics: media.pics.slice(0, 9),
    video: media.video,
    poster: media.poster
  }
})

const article = computed(() => {
  if (kind.value !== 1) return null
  const c = props.item.contentJson
  if (!c || !Number(c.cid)) return { gone: true, title: '', text: '', cover: '' }
  return {
    gone: false,
    title: c.title || '',
    text: cutText(c.text, 80),
    cover: c.images?.[0] || ''
  }
})

const shop = computed(() => {
  if (kind.value !== 5) return null
  const s = props.item.shopJson
  if (!s || !Number(s.id)) return { gone: true, id: 0, title: '', text: '', cover: '', price: '', num: 0 }
  return {
    gone: false,
    id: Number(s.id),
    title: s.title || '',
    text: '',
    cover: s.imgurl || '',
    price: String(s.price ?? ''),
    num: Number(s.num ?? 0)
  }
})

function openSpace(ev: MouseEvent | KeyboardEvent) {
  if ((ev.target as HTMLElement).closest('a')) return
  navigateTo(spaceHref(Number(props.item.id)))
}

const { open: openPreview } = useImagePreview()
function previewPics(images: string[], index: number) {
  openPreview(images, index)
}

function openForward(ev: MouseEvent | KeyboardEvent) {
  if ((ev.target as HTMLElement).closest('a')) return
  const id = Number(props.item.forwardJson?.id || 0)
  if (id) navigateTo(spaceHref(id))
}
</script>

<template>
  <article class="mrow">
    <header class="mrow__head">
      <NuxtLink v-if="item.userJson?.uid" class="mrow__who" :to="`/user/${item.userJson.uid}`">
        <img v-if="item.userJson?.avatar" class="mrow__avatar" :src="item.userJson.avatar" alt="" loading="lazy" decoding="async" />
        <span class="mrow__name">{{ userDisplayNameOr(item.userJson) }}</span>
      </NuxtLink>
      <span v-else class="mrow__name">用户已注销</span>
      <time class="mrow__when">{{ when }}</time>
    </header>

    <div class="mrow__body" role="link" tabindex="0" @click="openSpace" @keydown.enter.prevent="openSpace">
      <p class="mrow__text">
        <span v-if="kind === 3" class="mrow__kind">[动态评论]</span>
        <span v-html="html" />
      </p>

      <div v-if="kind === 0 && pics.length" class="mrow__pics">
        <img v-for="(src, i) in pics" :key="src + i" :src="src" alt="动态配图" loading="lazy" decoding="async" @click.stop="previewPics(pics, i)" />
      </div>
    </div>

    <div v-if="video.url" class="mrow__video">
      <video :src="video.url" :poster="video.poster || undefined" controls preload="metadata" playsinline />
    </div>

    <div v-if="article" class="mrow__card">
      <template v-if="article.gone">
        <p class="mrow__card-title">文章不存在</p>
        <p class="mrow__card-note">该文章已被删除或数据缺失！</p>
      </template>
      <template v-else>
        <img v-if="article.cover" class="mrow__card-pic" :src="article.cover" alt="" loading="lazy" decoding="async" @click.stop="previewPics([article.cover], 0)" />
        <p class="mrow__card-title">{{ article.title }}</p>
        <p class="mrow__card-note">{{ article.text }}</p>
        <p class="mrow__card-note">文章详情暂只在 App 内查看</p>
      </template>
    </div>

    <div v-if="forward" class="mrow__fwd">
      <template v-if="forward.gone">
        <p class="mrow__card-note">该动态已被删除或数据缺失！</p>
      </template>
      <template v-else>
        <div class="mrow__fwd-link" role="link" tabindex="0" @click="openForward" @keydown.enter.prevent="openForward">
          <p class="mrow__fwd-who">@{{ forward.name }}：</p>
          <p class="mrow__fwd-text" v-html="forward.text" />
          <div v-if="forward.pics.length" class="mrow__pics">
            <img v-for="(src, i) in forward.pics" :key="src + i" :src="src" alt="" loading="lazy" decoding="async" @click.stop="previewPics(forward.pics, i)" />
          </div>
        </div>
        <video
          v-if="forward.video"
          class="mrow__fwd-video"
          :src="forward.video"
          :poster="forward.poster || undefined"
          controls
          preload="metadata"
          playsinline
        />
      </template>
    </div>

    <NuxtLink v-if="shop" class="mrow__card" :to="shop.gone ? spaceHref(Number(item.id)) : `/shop/${shop.id}`">
      <template v-if="shop.gone">
        <p class="mrow__card-title">该商品不存在或已被删除！</p>
        <p class="mrow__card-price">-- {{ currencyName }}</p>
        <p class="mrow__card-note">剩余数量：0</p>
      </template>
      <template v-else>
        <img v-if="shop.cover" class="mrow__card-pic" :src="shop.cover" alt="" loading="lazy" decoding="async" @click.stop.prevent="previewPics([shop.cover], 0)" />
        <p class="mrow__card-title">{{ shop.title }}</p>
        <p class="mrow__card-price">{{ shop.price }} {{ currencyName }}</p>
        <p class="mrow__card-note">剩余数量：{{ shop.num }}</p>
      </template>
    </NuxtLink>

    <footer class="mrow__acts">
      <button class="mrow__del" type="button" :disabled="busy" @click="emit('remove')">
        {{ busy ? '删除中…' : '删除' }}
      </button>
    </footer>
  </article>
</template>