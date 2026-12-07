<script setup lang="ts">
import type { StarSpace } from '~/types/starpro'
import type { SheetAction } from '~/utils/postPermissions'
import { initialUpper } from '~/utils/text'
import { localOf, levelOf } from '~/utils/formatApp'
import { userDisplayName } from '~/utils/mention'
import { shanghaiMinute } from '~/utils/time'
import {
  commentHtml,
  commentPics,
  commentUid,
  parentHtml,
  parentName,
  parentOf,
  parentPics
} from '~/utils/comment'

/**
 * 动态评论行（App `pages/components/spaceCommentItem.vue`）。
 * 评论区列表与转发行共用这个组件：两者都是 `StarSpace`，动作与判据一致。
 * 楼中楼判据用 `parentOf` 而不是帖子评论的 `hasParent` —— 动态评论不返回 `parent` 标记。
 */
const props = defineProps<{
  item: StarSpace
  names?: Record<string, string>
  actions: SheetAction[]
}>()

const emit = defineEmits<{ like: []; reply: []; act: [key: SheetAction['key']] }>()
const { open: openPreview } = useImagePreview()

function previewPics(images: string[], index: number) {
  openPreview(images, index)
}

/** App `spaceCommentItem.vue:24 COMMENT_CLAMP_LINES = 4`，容差 2px */
const CLAMP_TOLERANCE = 2

const bodyEl = ref<HTMLElement | null>(null)
const quoteEl = ref<HTMLElement | null>(null)
const bodyOpen = ref(false)
const quoteOpen = ref(false)
const moreOpen = ref(false)
const bodyOver = ref(false)
const quoteOver = ref(false)

const names = computed(() => props.names || {})
const uid = computed(() => commentUid(props.item))
const name = computed(() => {
  const label = userDisplayName(props.item.userJson)
  return label || (uid.value ? `用户${uid.value}` : '用户已注销')
})
const initial = computed(() => initialUpper(name.value))
const isVip = computed(() => Number(props.item.userJson?.isvip || 0) > 0)
const level = computed(() => levelOf(props.item.userJson?.experience))
const verified = computed(() => Number(props.item.userJson?.lvrz || 0) === 1)
const land = computed(() => localOf(props.item.userJson?.local))
/** App `v-if="item.text!='[图片]'"`：纯图评论的正文是占位符，不渲染文字 */
const bodyHtml = computed(() => (props.item.text === '[图片]' ? '' : commentHtml(props.item, names.value)))
const pics = computed(() => commentPics(props.item))
const quote = computed(() => parentOf(props.item))
const quoteName = computed(() => parentName(props.item))
const quoteHtml = computed(() => parentHtml(props.item, names.value))
const quotePics = computed(() => parentPics(props.item))
const likeLabel = computed(() => (Number(props.item.likes || 0) > 0 ? `赞 ${props.item.likes}` : '赞'))
const bodyLabel = computed(() => (bodyOpen.value ? '收起' : '展开全文'))
const quoteLabel = computed(() => (quoteOpen.value ? '收起' : '展开全文'))

function measure() {
  if (!import.meta.client) return
  const body = bodyEl.value
  if (body) bodyOver.value = body.scrollHeight > body.clientHeight + CLAMP_TOLERANCE
  const quoteBox = quoteEl.value
  if (quoteBox) quoteOver.value = quoteBox.scrollHeight > quoteBox.clientHeight + CLAMP_TOLERANCE
}

function pick(key: SheetAction['key']) {
  moreOpen.value = false
  emit('act', key)
}

onMounted(() => {
  measure()
  window.addEventListener('resize', measure)
})

watch(() => props.item.text, () => nextTick(measure))

onBeforeUnmount(() => {
  if (import.meta.client) window.removeEventListener('resize', measure)
})
</script>

<template>
  <li class="sp__reply">
    <NuxtLink v-if="uid" class="sp__who" :to="`/user/${uid}?from=space`">
      <span class="sp__avawrap">
        <img
          v-if="item.userJson?.avatar"
          class="sp__avatar sp__avatar--sm"
          :src="item.userJson.avatar"
          :alt="`${name} 的头像`"
        >
        <span v-else class="sp__ava-t" aria-hidden="true">{{ initial }}</span>
        <UserVerifyBadge v-if="verified" :verified-name="item.userJson?.lvrzName" />
      </span>
      <span>{{ name }}</span>
      <UserBadges :level="level" :vip="isVip" :show-level="false" />
    </NuxtLink>
    <p v-else class="sp__who">{{ name }}</p>

    <div v-if="quote" class="sp__quote">
      <b class="sp__quote-who">{{ quoteName }}：</b>
      <div
        v-if="quoteHtml"
        ref="quoteEl"
        class="sp__replytext sp__replytext--quote"
        :class="{ 'is-open': quoteOpen }"
        v-html="quoteHtml"
      />
      <div v-if="quotePics.length" class="sp__reply-pics">
        <a v-for="(src, i) in quotePics" :key="`qp${i}`" :href="src" target="_blank" rel="noopener noreferrer nofollow" @click.prevent="previewPics(quotePics, i)">
          <img :src="src" :alt="`上一层配图 ${i + 1}`" loading="lazy" decoding="async">
        </a>
      </div>
      <button v-if="quoteOver" class="sp__zbtn nowrap" type="button" @click="quoteOpen = !quoteOpen">
        {{ quoteLabel }}
      </button>
    </div>

    <div
      v-if="bodyHtml"
      ref="bodyEl"
      class="sp__replytext"
      :class="{ 'is-open': bodyOpen }"
      v-html="bodyHtml"
    />
    <button v-if="bodyOver" class="sp__zbtn nowrap" type="button" @click="bodyOpen = !bodyOpen">
      {{ bodyLabel }}
    </button>

    <div v-if="pics.length" class="sp__reply-pics">
      <a v-for="(src, i) in pics" :key="`p${i}`" :href="src" target="_blank" rel="noopener noreferrer nofollow" @click.prevent="previewPics(pics, i)">
        <img :src="src" :alt="`评论配图 ${i + 1}`" loading="lazy" decoding="async">
      </a>
    </div>

    <div class="sp__replyfoot">
      <span class="sp__when">
        {{ shanghaiMinute(item.created) }}<span v-if="land" class="sp__land">{{ land }}</span>
      </span>
      <span class="sp__replyacts">
        <button class="sp__zbtn nowrap" type="button" @click="emit('reply')"><AppIcon name="reply" :size="14" />回复</button>
        <button
          class="sp__zbtn nowrap"
          type="button"
          :class="{ 'is-on': Number(item.isLikes || 0) === 1 }"
          @click="emit('like')"
        >
          <AppIcon name="heart" :size="14" />{{ likeLabel }}
        </button>
        <span v-if="actions.length" class="sp__more">
          <button class="sp__zbtn nowrap" type="button" @click="moreOpen = !moreOpen"><AppIcon name="more" :size="14" />更多</button>
          <ul v-if="moreOpen" class="sp__sheet">
            <li v-for="a in actions" :key="a.key">
              <button
                class="sp__zbtn nowrap"
                :class="{ 'sp__zbtn--danger': a.key === 'delete' }"
                type="button"
                @click="pick(a.key)"
              >
                {{ a.label }}
              </button>
            </li>
          </ul>
        </span>
      </span>
    </div>
  </li>
</template>