<script setup lang="ts">
import { useSpaceDetail } from '~/composables/useSpaceDetail'
import { renderRich } from '~/utils/richText'
import { splitPics } from '~/utils/postMedia'
import { shanghaiMinute } from '~/utils/time'

const route = useRoute()
const id = Number(route.params.id)
definePageMeta({ key: route => route.path })
if (!Number.isFinite(id) || id <= 0) {
  throw createError({ statusCode: 404, statusMessage: '动态不存在' })
}

const { space, replies, forwards, like, liking, reply, sending } = await useSpaceDetail(id)
const {
  items: replyList,
  loading: replyLoading,
  done: replyDone,
  loaded: replyLoaded,
  more: replyMore
} = replies
const { items: forwardList } = forwards

/** 小标题文案在脚本里拼好：模板里只留短标识符，长串统计字段不进标题 */
const replyTitle = computed(() => `回复 ${replyList.value.length}`)
const forwardTitle = computed(() => `转发 ${forwardList.value.length}`)

const html = computed(() =>
  space.value ? renderRich(space.value.text || '', { isComment: false, isVip: false, isAuthor: false, purview: 0 }) : ''
)
const pics = computed(() => splitPics(space.value?.pic))
const draft = ref('')

async function submit() {
  if (await reply(draft.value)) draft.value = ''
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
        <NuxtLink v-if="space.userJson?.uid || space.uid" class="sp__who" :to="`/user/${space.userJson?.uid || space.uid}`">
          <img v-if="space.userJson?.avatar" class="sp__avatar" :src="space.userJson.avatar" :alt="space.userJson?.name || '头像'">
          <span>{{ space.userJson?.name || '匿名' }}</span>
          <time class="sp__when">{{ shanghaiMinute(space.created) }}</time>
        </NuxtLink>
        <div class="sp__text" v-html="html" />
        <div v-if="pics.length" class="us-space__pics" :class="`us-space__pics--${Math.min(pics.length, 9)}`">
          <div v-for="(src, i) in pics.slice(0, 9)" :key="src + i" class="us-space__pic">
            <img :src="src" alt="动态配图" loading="lazy">
          </div>
        </div>
        <div v-if="space.forwardJson" class="sp__fwd">
          <p class="sp__fwdwho">@{{ space.forwardJson.username || '原文' }}</p>
          <p class="sp__fwdtext">{{ space.forwardJson.text }}</p>
        </div>
        <div class="sp__acts">
          <button class="mlist__actbtn" :disabled="liking" @click="like">
            {{ Number(space.isLikes) === 1 ? '已赞' : '点赞' }} {{ space.likes || 0 }}
          </button>
          <NuxtLink class="mlist__actbtn" :to="`/report?from=${encodeURIComponent(`/space/${id}`)}`">举报</NuxtLink>
        </div>
      </article>

      <form class="sp__form" @submit.prevent="submit">
        <textarea v-model="draft" class="sp__input" rows="3" placeholder="写下你的回复…" maxlength="500" />
        <button class="mlist__actbtn" type="submit" :disabled="sending || !draft.trim()">回复</button>
      </form>

      <h2 class="mlist__subtitle">{{ replyTitle }}</h2>
      <ul v-if="replyList.length" class="sp__replies">
        <li v-for="r in replyList" :key="r.id" class="sp__reply">
          <NuxtLink class="sp__who" :to="`/user/${r.userJson?.uid || r.uid}`">
            <img v-if="r.userJson?.avatar" class="sp__avatar sp__avatar--sm" :src="r.userJson.avatar" :alt="r.userJson?.name || '头像'">
            <span>{{ r.userJson?.name || '匿名' }}</span>
          </NuxtLink>
          <p class="sp__replytext">{{ r.text }}</p>
          <time class="sp__when">{{ shanghaiMinute(r.created) }}</time>
        </li>
      </ul>
      <p v-else class="mlist__state">{{ replyLoaded ? '还没有回复。' : '正在取回复…' }}</p>
      <button v-if="!replyDone" class="mlist__more" :disabled="replyLoading" @click="replyMore()">
        {{ replyLoading ? '加载中…' : '加载更多回复' }}
      </button>

      <template v-if="forwardList.length">
        <h2 class="mlist__subtitle">{{ forwardTitle }}</h2>
        <ul class="sp__replies">
          <li v-for="f in forwardList" :key="f.id" class="sp__reply">
            <NuxtLink class="sp__who" :to="`/user/${f.userJson?.uid || f.uid}`">
              <span>{{ f.userJson?.name || '匿名' }}</span>
            </NuxtLink>
            <p class="sp__replytext">{{ f.text }}</p>
          </li>
        </ul>
      </template>
    </template>
  </main>
</template>