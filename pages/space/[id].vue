<script setup lang="ts">
import { useSpaceDetail } from '~/composables/useSpaceDetail'
import { formatNumber, localOf } from '~/utils/formatApp'
import { renderRich } from '~/utils/richText'
import { shanghaiMinute } from '~/utils/time'
import { spaceReportTo } from '~/utils/reportLink'
import { spaceForwardMedia, spaceImagePics, spaceVideo } from '~/utils/spaceMedia'

const route = useRoute()
const id = Number(route.params.id)
definePageMeta({ key: route => route.path })
if (!Number.isFinite(id) || id <= 0) {
  throw createError({ statusCode: 404, statusMessage: '动态不存在' })
}

const { space, replies, forwards, like, liking, reply, forward, likeItem, remove, isSelf, isAdmin, sending } =
  await useSpaceDetail(id)
const {
  items: replyList,
  loading: replyLoading,
  done: replyDone,
  loaded: replyLoaded,
  more: replyMore
} = replies
const {
  items: forwardList,
  loading: forwardLoading,
  done: forwardDone,
  loaded: forwardLoaded,
  more: forwardMore
} = forwards

/** 条数取动态本身的总数：列表只是分页里的一段，拿它当总数会越翻越大 */
const replyTitle = computed(() => `评论 ${formatNumber(space.value?.reply)}`)
const forwardTitle = computed(() => `转发 ${formatNumber(space.value?.forward)}`)

const html = computed(() =>
  space.value ? renderRich(space.value.text || '', { isComment: false, isVip: false, isAuthor: false, purview: 0 }) : ''
)
const pics = computed(() => spaceImagePics(space.value?.type, space.value?.pic))
const shownPics = computed(() => pics.value.slice(0, 9))
const video = computed(() => spaceVideo(space.value))
const fwd = computed(() => {
  const f = space.value?.forwardJson
  if (!f) return null
  const media = spaceForwardMedia(f)
  return { id: Number(f.id || 0), name: f.username || 'TA', text: f.text || '', ...media }
})
const article = computed(() => {
  if (Number(space.value?.type) !== 1) return null
  const c = space.value?.contentJson
  if (!c || !Number(c.cid)) return { gone: true, title: '', text: '', cover: '' }
  return { gone: false, title: c.title || '', text: c.text || '', cover: c.images?.[0] || '' }
})
/** App `pages/components/spaceItem.vue:27` 缺省「用户已注销」 */
const authorName = computed(() => space.value?.userJson?.name || '用户已注销')
const authorUid = computed(() => Number(space.value?.userJson?.uid || space.value?.uid || 0))
const land = computed(() => localOf(space.value?.userJson?.local))
const reportTo = computed(() => spaceReportTo(id, space.value))

const draft = ref('')
/** App 把「评论」和「转发」拆成两个入口（footer 的 转发 / 评论），这里同一块输入框换模式 */
const mode = ref<'reply' | 'forward'>('reply')
const placeholder = computed(() => (mode.value === 'reply' ? '写下你的回复…' : '说点什么，再转发这条动态…'))
const submitLabel = computed(() => {
  if (sending.value) return mode.value === 'reply' ? '回复中' : '转发中'
  return mode.value === 'reply' ? '回复' : '转发'
})

async function submit() {
  const ok = await (mode.value === 'reply' ? reply(draft.value) : forward(draft.value))
  if (ok) draft.value = ''
}

await replies.reload()
await forwards.reload()
if (!space.value) throw createError({ statusCode: 404, statusMessage: '动态不存在' })
useHead({ title: '动态 · ViceTable' })
</script>

<template>
  <main class="mlist sp">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" to="/me/moments">←</NuxtLink>
      <h1 class="mlist__title">动态</h1>
    </header>

    <template v-if="space">
      <article class="sp__main">
        <NuxtLink v-if="authorUid" class="sp__who" :to="`/user/${authorUid}`">
          <img v-if="space.userJson?.avatar" class="sp__avatar" :src="space.userJson.avatar" :alt="`${authorName} 的头像`">
          <span>{{ authorName }}</span>
          <time class="sp__when">{{ shanghaiMinute(space.created) }}</time>
          <span v-if="land" class="sp__land">{{ land }}</span>
        </NuxtLink>
        <p v-else class="sp__who">{{ authorName }}</p>

        <div class="sp__text" v-html="html" />

        <div v-if="video.url" class="sp__video">
          <video :src="video.url" :poster="video.poster || undefined" controls preload="metadata" playsinline />
        </div>

        <div v-if="shownPics.length" class="us-space__pics" :class="`us-space__pics--${Math.min(shownPics.length, 9)}`">
          <div v-for="(src, i) in shownPics" :key="src + i" class="us-space__pic">
            <img :src="src" alt="动态配图" :loading="i === 0 ? undefined : 'lazy'" decoding="async">
          </div>
        </div>

        <div v-if="article" class="sp__card">
          <template v-if="article.gone">
            <p class="sp__card-title">文章不存在</p>
            <p class="sp__card-note">该文章已被删除或数据缺失！</p>
          </template>
          <template v-else>
            <img v-if="article.cover" class="sp__card-pic" :src="article.cover" alt="" loading="lazy" decoding="async">
            <p class="sp__card-title">{{ article.title }}</p>
            <p class="sp__card-note">{{ article.text }}</p>
            <p class="sp__card-note">文章详情暂只在 App 内查看</p>
          </template>
        </div>

        <div v-if="fwd" class="sp__fwd">
          <template v-if="!fwd.id">
            <p class="sp__fwdtext">该动态已被删除！</p>
          </template>
          <template v-else>
            <NuxtLink class="sp__fwd-link" :to="`/space/${fwd.id}`">
              <p class="sp__fwdwho">@{{ fwd.name }}：</p>
              <p class="sp__fwdtext">{{ fwd.text }}</p>
              <div v-if="fwd.pics.length" class="sp__fwd-pics">
                <img v-for="(src, i) in fwd.pics.slice(0, 9)" :key="src + i" :src="src" alt="转发配图" loading="lazy" decoding="async">
              </div>
            </NuxtLink>
            <video
              v-if="fwd.video"
              class="sp__fwd-video"
              :src="fwd.video"
              :poster="fwd.poster || undefined"
              controls
              preload="metadata"
              playsinline
            />
          </template>
        </div>

        <div class="sp__acts">
          <button class="mlist__actbtn" :disabled="liking" @click="like">
            {{ Number(space.isLikes) === 1 ? '已赞' : '点赞' }} {{ formatNumber(space.likes) }}
          </button>
          <!-- App 的分支：站长/编辑能删任何一条，本人删自己的，其余人举报 -->
          <button v-if="isAdmin || isSelf" class="mlist__actbtn" type="button" @click="remove">删除</button>
          <NuxtLink v-else class="mlist__actbtn" :to="reportTo">举报</NuxtLink>
        </div>
      </article>

      <form class="sp__form" @submit.prevent="submit">
        <div class="sp__modes">
          <button
            class="sp__mode"
            :class="{ 'is-on': mode === 'reply' }"
            type="button"
            @click="mode = 'reply'"
          >
            评论
          </button>
          <button
            class="sp__mode"
            :class="{ 'is-on': mode === 'forward' }"
            type="button"
            @click="mode = 'forward'"
          >
            转发
          </button>
        </div>
        <textarea v-model="draft" class="sp__input" rows="3" :placeholder="placeholder" maxlength="500" />
        <button class="mlist__actbtn" type="submit" :disabled="sending || !draft.trim()">{{ submitLabel }}</button>
      </form>

      <h2 class="mlist__subtitle">{{ replyTitle }}</h2>
      <ul v-if="replyList.length" class="sp__replies">
        <li v-for="r in replyList" :key="r.id" class="sp__reply">
          <NuxtLink class="sp__who" :to="`/user/${r.userJson?.uid || r.uid}`">
            <img v-if="r.userJson?.avatar" class="sp__avatar sp__avatar--sm" :src="r.userJson.avatar" :alt="`${r.userJson?.name || '用户已注销'} 的头像`">
            <span>{{ r.userJson?.name || '用户已注销' }}</span>
          </NuxtLink>
          <p class="sp__replytext">{{ r.text }}</p>
          <div class="sp__replyfoot">
            <time class="sp__when">{{ shanghaiMinute(r.created) }}</time>
            <button class="sp__zbtn" type="button" @click="likeItem(r)">
              {{ Number(r.isLikes) === 1 ? '已赞' : '赞' }} {{ formatNumber(r.likes) }}
            </button>
          </div>
        </li>
      </ul>
      <p v-else class="mlist__state">{{ replyLoaded ? '暂时没有消息' : '正在取回复…' }}</p>
      <button v-if="!replyDone" class="mlist__more" :disabled="replyLoading" @click="replyMore()">
        {{ replyLoading ? '加载中…' : '加载更多回复' }}
      </button>

      <h2 class="mlist__subtitle">{{ forwardTitle }}</h2>
      <ul v-if="forwardList.length" class="sp__replies">
        <li v-for="f in forwardList" :key="f.id" class="sp__reply">
          <NuxtLink class="sp__who" :to="`/user/${f.userJson?.uid || f.uid}`">
            <span>{{ f.userJson?.name || '用户已注销' }}</span>
          </NuxtLink>
          <p class="sp__replytext">{{ f.text }}</p>
          <div class="sp__replyfoot">
            <time class="sp__when">{{ shanghaiMinute(f.created) }}</time>
            <button class="sp__zbtn" type="button" @click="likeItem(f)">
              {{ Number(f.isLikes) === 1 ? '已赞' : '赞' }} {{ formatNumber(f.likes) }}
            </button>
          </div>
        </li>
      </ul>
      <p v-else class="mlist__state">{{ forwardLoaded ? '暂时还没有人转发' : '正在取转发…' }}</p>
      <button v-if="!forwardDone" class="mlist__more" :disabled="forwardLoading" @click="forwardMore()">
        {{ forwardLoading ? '加载中…' : '加载更多转发' }}
      </button>
    </template>
  </main>
</template>