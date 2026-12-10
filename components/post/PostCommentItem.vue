<template>
  <li :id="`pc-${comment.id}`" class="pd-cm">
    <NuxtLink class="pd-cm__ava" :to="`/user/${uid}?from=post`">
      <img
        v-if="comment.userJson?.avatar"
        :src="comment.userJson.avatar"
        :alt="comment.userJson?.name || '评论者'"
        fetchpriority="high"
      />
      <span v-else class="pd-cm__ava-t" aria-hidden="true">{{ initial }}</span>
      <UserVerifyBadge v-if="verified" :verified-name="verifiedName" />
    </NuxtLink>
    <div class="pd-cm__body">
      <p class="pd-cm__head">
        <NuxtLink class="pd-cm__who" :to="`/user/${uid}?from=post`">{{ comment.userJson?.name || '用户已注销' }}</NuxtLink>
        <UserBadges :level="level" :vip="comment.userJson?.isvip" />
        <span class="pd-cm__date">{{ formatDate(comment.created) }}</span>
      </p>

      <!-- 楼中楼引用：App postCommentItem.vue:283-300，parentJson 只有 {id,text,username} -->
      <div v-if="quote" class="pd-cm__quote">
        <b class="pd-cm__quote-who">{{ quoteName }}：</b>
        <div
          v-if="quoteHtml"
          ref="quoteEl"
          class="pd-cm__text pd-cm__text--quote"
          :class="{ 'is-open': quoteOpen }"
          v-html="quoteHtml"
        />
        <div v-if="quotePics.length" class="pd-cm__pics pd-cm__pics--quote">
          <a
            v-for="(p, i) in quotePics"
            :key="'qp' + i"
            :href="p"
            target="_blank"
            rel="noopener noreferrer nofollow"
            @click.prevent="previewPics(quotePics, i)"
          >
            <img :src="p" :alt="`上一层配图 ${i + 1}`" loading="lazy" />
          </a>
        </div>
        <button v-if="quoteOver" class="pd-cm__toggle nowrap" type="button" @click="quoteOpen = !quoteOpen">
          {{ quoteLabel }}
        </button>
      </div>

      <div ref="textEl" class="pd-cm__text" :class="{ 'is-open': textOpen }" v-html="html" />
      <button v-if="textOver" class="pd-cm__toggle nowrap" type="button" @click="textOpen = !textOpen">
        {{ textLabel }}
      </button>

      <div v-if="pics.length" class="pd-cm__pics">
        <a v-for="(p, i) in pics" :key="'p' + i" :href="p" target="_blank" rel="noopener noreferrer nofollow" @click.prevent="previewPics(pics, i)">
          <img :src="p" :alt="`评论图 ${i + 1}`" loading="lazy" />
        </a>
      </div>

      <div class="pd-cm__acts">
        <button
          class="pd-cm__act nowrap"
          type="button"
          :class="{ 'is-on': Number(comment.isLikes || 0) === 1 }"
          @click="emit('like')"
        >
          <AppIcon name="heart" :size="15" :filled="Number(comment.isLikes || 0) === 1" />
          <span>{{ likeLabel }}</span>
        </button>
        <button class="pd-cm__act" type="button" @click="emit('reply')">
          <AppIcon name="reply" :size="15" /><span>回复</span>
        </button>
        <div v-if="actions.length" class="pd-cm__more">
          <button class="pd-cm__act" type="button" @click="moreOpen = !moreOpen">
            <AppIcon name="more" :size="15" /><span>更多</span>
          </button>
          <ul v-if="moreOpen" class="pd-cm__sheet">
            <li v-for="a in actions" :key="a.key">
              <button
                class="pd-cm__sheet-btn"
                :class="{ 'pd-cm__sheet-btn--danger': a.key === 'delete' }"
                type="button"
                @click="pick(a.key)"
              >
                {{ a.label }}
              </button>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </li>
</template>

<script setup lang="ts">
import type { StarComment } from '~/types/starpro'
import type { SheetAction } from '~/utils/postPermissions'
import { formatDate, levelOf } from '~/utils/formatApp'
import { initialUpper } from '~/utils/text'
import {
  commentHtml,
  commentPics,
  commentUid,
  hasParent,
  parentHtml,
  parentName,
  parentPics
} from '~/utils/comment'

/** App `postCommentItem.vue:171-172 COMMENT_CLAMP_LINES = 4`，容差 2px */
const OVERFLOW_TOLERANCE = 2

const props = defineProps<{
  comment: StarComment
  names: Record<string, string>
  actions: SheetAction[]
}>()

const emit = defineEmits<{ like: []; reply: []; act: [key: SheetAction['key']] }>()
const { open: openPreview } = useImagePreview()
const badges = useUserBadges()

function previewPics(images: string[], index: number) {
  openPreview(images, index)
}

const textEl = ref<HTMLElement | null>(null)
const quoteEl = ref<HTMLElement | null>(null)
const textOpen = ref(false)
const quoteOpen = ref(false)
const moreOpen = ref(false)
const textOver = ref(false)
const quoteOver = ref(false)

const uid = computed(() => commentUid(props.comment))
/** 首字母占位：大写放在数据里（样式表不再用 text-transform） */
const initial = computed(() => initialUpper(props.comment.userJson?.name))
const verified = computed(
  () => Number(props.comment.userJson?.lvrz || badges.info(uid.value)?.lvrz || 0) === 1
)
const verifiedName = computed(
  () => props.comment.userJson?.lvrzName || badges.info(uid.value)?.lvrzName || ''
)
const level = computed(() => levelOf(Number(props.comment.userJson?.experience || 0)))
const html = computed(() => commentHtml(props.comment, props.names))
const pics = computed(() => commentPics(props.comment))
const quote = computed(() => hasParent(props.comment))
const quoteName = computed(() => parentName(props.comment))
const quoteHtml = computed(() => parentHtml(props.comment, props.names))
const quotePics = computed(() => parentPics(props.comment))
const likeLabel = computed(() =>
  Number(props.comment.likes || 0) > 0 ? `赞 ${props.comment.likes}` : '赞'
)
const textLabel = computed(() => (textOpen.value ? '收起' : '展开全文'))
const quoteLabel = computed(() => (quoteOpen.value ? '收起' : '展开全文'))

function measure() {
  if (!import.meta.client) return
  const t = textEl.value
  if (t) textOver.value = t.scrollHeight > t.clientHeight + OVERFLOW_TOLERANCE
  const q = quoteEl.value
  if (q) quoteOver.value = q.scrollHeight > q.clientHeight + OVERFLOW_TOLERANCE
}

function pick(key: SheetAction['key']) {
  moreOpen.value = false
  emit('act', key)
}

onMounted(() => {
  measure()
  window.addEventListener('resize', measure)
})

watch(() => props.comment.text, () => nextTick(measure))

onBeforeUnmount(() => {
  if (import.meta.client) window.removeEventListener('resize', measure)
})
</script>
