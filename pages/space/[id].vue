<script setup lang="ts">
import type { StarSpace } from '~/types/starpro'
import { useSpaceDetail } from '~/composables/useSpaceDetail'
import { formatNumber, localOf } from '~/utils/formatApp'
import { cachedMentionNames, collectMentionUids, userDisplayName, userDisplayNameOr } from '~/utils/mention'
import { renderRich, commentToText } from '~/utils/richText'
import { shanghaiMinute } from '~/utils/time'
import { spaceCommentReportTo, spaceReportTo } from '~/utils/reportLink'
import { spaceForwardMedia, spaceImagePics, spaceVideo } from '~/utils/spaceMedia'
import { copyText } from '~/utils/clipboard'
import { commentUid } from '~/utils/comment'
import type { SheetAction } from '~/utils/postPermissions'

const route = useRoute()
const id = Number(route.params.id)
definePageMeta({ key: route => route.path })
if (!Number.isFinite(id) || id <= 0) {
  throw createError({ statusCode: 404, statusMessage: '动态不存在' })
}

const {
  space,
  replies,
  forwards,
  like,
  liking,
  reply,
  forward,
  likeItem,
  remove,
  removeItem,
  isSelf,
  isAdmin,
  sending,
  myUid
} = await useSpaceDetail(id)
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
const feedback = useFeedback()
const auth = useAuth()
const badges = useUserBadges()
const mentionNames = ref<Record<string, string>>({})

/** 动态正文/评论/转发里被 @ 的人：commentItem 不返回昵称字段，按 uid 补查 userInfo */
const mentionUids = computed(() =>
  collectMentionUids([
    space.value?.text,
    space.value?.forwardJson?.text,
    ...replyList.value.map((row) => row.text),
    ...forwardList.value.map((row) => row.text)
  ])
)
async function hydrateMentionNames() {
  const uids = mentionUids.value
  if (!uids.length) {
    mentionNames.value = {}
    return
  }
  await badges.ensure(uids)
  mentionNames.value = Object.fromEntries(uids.map((uid) => [String(uid), badges.displayName(uid)]))
}
await hydrateMentionNames()
watch(() => mentionUids.value.join(','), () => void hydrateMentionNames())

/** 动态、评论、转发、当前用户里出现的人：@[uid] 用它显示昵称，而不是 uid */
const spaceNames = computed(() => {
  const map: Record<string, string> = { ...cachedMentionNames(), ...mentionNames.value }
  const add = (user: { uid?: number; name?: string; screenName?: string } | null | undefined) => {
    const uid = Number(user?.uid || 0)
    const name = userDisplayName(user)
    if (!uid || !name) return
    const current = map[String(uid)]
    /** 数字账号可以盖掉「用户{uid}」兜底，但不要盖掉已设置的名字 */
    if (/^\d+$/.test(name) && current && !/^\d+$/.test(current) && current !== `用户${uid}`) return
    map[String(uid)] = name
  }
  add(space.value?.userJson)
  add(auth.user)
  for (const row of replyList.value) add(row.userJson)
  for (const row of forwardList.value) add(row.userJson)
  return map
})

/** 条数取动态本身的总数：列表只是分页里的一段，拿它当总数会越翻越大 */
const replyTitle = computed(() => `评论 ${formatNumber(space.value?.reply)}`)
const forwardTitle = computed(() => `转发 ${formatNumber(space.value?.forward)}`)

function renderSpaceRich(text: string) {
  return renderRich(text, {
    isComment: false,
    isVip: false,
    isAuthor: false,
    purview: 0,
    names: spaceNames.value
  })
}
const html = computed(() => (space.value ? renderSpaceRich(space.value.text || '') : ''))
const pics = computed(() => spaceImagePics(space.value?.type, space.value?.pic))
const shownPics = computed(() => pics.value.slice(0, 9))
const video = computed(() => spaceVideo(space.value))
const fwd = computed(() => {
  const f = space.value?.forwardJson
  if (!f) return null
  const media = spaceForwardMedia(f)
  return {
    id: Number(f.id || 0),
    name: f.username || 'TA',
    text: f.text || '',
    html: renderSpaceRich(f.text || ''),
    ...media
  }
})
function openForward() {
  const target = fwd.value
  if (target?.id) void navigateTo(`/space/${target.id}`)
}
const article = computed(() => {
  if (Number(space.value?.type) !== 1) return null
  const c = space.value?.contentJson
  if (!c || !Number(c.cid)) return { gone: true, title: '', text: '', cover: '' }
  return { gone: false, title: c.title || '', text: c.text || '', cover: c.images?.[0] || '' }
})
const shop = computed(() => {
  if (Number(space.value?.type) !== 5) return null
  const s = space.value?.shopJson
  if (!s || !Number(s.id)) return { gone: true, title: '', cover: '', price: 0, num: 0 }
  return {
    gone: false,
    title: s.title || '',
    cover: s.imgurl || '',
    price: Number(s.price || 0),
    num: Number(s.num || 0)
  }
})
const post = computed(() => {
  if (Number(space.value?.type) !== 6) return null
  const p = space.value?.postJson
  if (!p || !Number(p.id)) return { gone: true, id: 0, title: '' }
  return { gone: false, id: Number(p.id), title: p.title || '' }
})
const authorName = computed(() => userDisplayNameOr(space.value?.userJson))
const authorUid = computed(() => Number(space.value?.userJson?.uid || space.value?.uid || 0))
const fromUser = computed(() => route.query.from === 'user')
const fromSearch = computed(() => route.query.from === 'search')
const fromMessages = computed(() => route.query.from === 'messages')
const fromMeMoments = computed(() => route.query.from === 'me-moments')
const fromFollow = computed(() => route.query.from === 'follow')
const fromFollowMe = computed(() => route.query.from === 'follow-me')
const fromMeFollows = computed(() => route.query.from === 'me-follows')
const crumbs = computed(() => {
  if (fromUser.value) {
    return [
      { label: '首页', to: '/' },
      { label: authorName.value, to: authorUid.value ? `/user/${authorUid.value}` : undefined },
      { label: '动态' },
      { label: `#${space.value?.id || id}` }
    ]
  }
  if (fromMessages.value) {
    return [
      { label: '首页', to: '/' },
      { label: '消息', to: '/messages/inbox' },
      { label: `${authorName.value} ${space.value?.id || id}` }
    ]
  }
  if (fromSearch.value) {
    return [
      { label: '首页', to: '/' },
      { label: '搜索', to: '/search' },
      { label: `${authorName.value} ${space.value?.id || id}` }
    ]
  }
  if (fromMeMoments.value) {
    return [
      { label: '首页', to: '/' },
      { label: '我的', to: '/me' },
      { label: '我的动态', to: '/me/moments' },
      { label: `${authorName.value} ${space.value?.id || id}` }
    ]
  }
  if (fromMeFollows.value) {
    return [
      { label: '首页', to: '/' },
      { label: '我的', to: '/me' },
      { label: '我的关注', to: '/me/follows' },
      { label: authorName.value, to: authorUid.value ? `/user/${authorUid.value}?from=me-follows` : undefined },
      { label: `动态 ${space.value?.id || id}` }
    ]
  }
  if (fromFollowMe.value) {
    return [
      { label: '首页', to: '/' },
      { label: '我的', to: '/me' },
      { label: '关注动态', to: '/follow?from=me' },
      { label: `${authorName.value} ${space.value?.id || id}` }
    ]
  }
  if (fromFollow.value) {
    return [
      { label: '首页', to: '/' },
      { label: '关注动态', to: '/follow' },
      { label: `${authorName.value} ${space.value?.id || id}` }
    ]
  }
  return [
    { label: '首页', to: '/' },
    { label: '动态', to: '/moments' },
    { label: `${authorName.value} ${space.value?.id || id}` }
  ]
})
const land = computed(() => localOf(space.value?.userJson?.local))
const reportTo = computed(() => spaceReportTo(id, space.value, spaceNames.value))

const draft = ref('')
const inputEl = ref<HTMLTextAreaElement | null>(null)
/** App 把「评论」和「转发」拆成两个入口（footer 的 转发 / 评论），这里同一块输入框换模式 */
const mode = ref<'reply' | 'forward'>('reply')
/** 被回复的那条评论；`toid` 换成它，App `space/reply.vue:231-233` */
const answerTo = ref<StarSpace | null>(null)
const answerName = computed(() => userDisplayNameOr(answerTo.value?.userJson))
const placeholder = computed(() => {
  if (mode.value === 'forward') return '说点什么，再转发这条动态…'
  if (answerTo.value) return `回复 ${answerName.value}…`
  return '写下你的回复…'
})
const submitLabel = computed(() => {
  if (sending.value) return mode.value === 'reply' ? '回复中' : '转发中'
  return mode.value === 'reply' ? '回复' : '转发'
})

async function submit() {
  const toid = mode.value === 'reply' ? answerTo.value?.id : undefined
  const ok = await (mode.value === 'reply' ? reply(draft.value, toid) : forward(draft.value))
  if (!ok) return
  draft.value = ''
  answerTo.value = null
}

function startAnswer(row: StarSpace) {
  mode.value = 'reply'
  answerTo.value = row
  inputEl.value?.focus()
}

/**
 * 评论与转发行的「更多」：App `spaceCommentItem.vue:165-184 commentSheetActions`
 * —— 举报（非本人）、复制（有正文）、删除（站长/编辑，或本人）。网页端没有封禁页，不生成。
 */
function actionsOf(row: StarSpace): SheetAction[] {
  const own = commentUid(row) === myUid.value && myUid.value > 0
  const out: SheetAction[] = []
  if (!own) out.push({ key: 'report', label: '举报' })
  if (commentToText(row.text || '', spaceNames.value)) out.push({ key: 'copy', label: '复制' })
  if (isAdmin.value || own) out.push({ key: 'delete', label: '删除', danger: true })
  return out
}

async function onAct(key: SheetAction['key'], row: StarSpace) {
  if (key === 'report') {
    await navigateTo(spaceCommentReportTo(id, row, spaceNames.value))
    return
  }
  if (key === 'copy') {
    feedback.note.value = (await copyText(commentToText(row.text || '', spaceNames.value))) ? '复制成功' : '复制失败了，长按手动选吧'
    return
  }
  if (key === 'delete') await removeItem(row)
}

await replies.reload()
await forwards.reload()
if (!space.value) throw createError({ statusCode: 404, statusMessage: '动态不存在' })
useHead({ title: '动态 · ViceTable' })
</script>

<template>
  <main class="mlist sp">
    <PageCrumb :items="crumbs" />
    <header class="mlist__head">
      <h1 class="mlist__title">动态</h1>
    </header>

    <template v-if="space">
      <article class="sp__main">
        <NuxtLink v-if="authorUid" class="sp__who" :to="`/user/${authorUid}?from=space`">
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

        <div v-if="shop" class="sp__card">
          <template v-if="shop.gone">
            <p class="sp__card-title">商品不存在</p>
            <p class="sp__card-note">该商品已被删除或数据缺失！</p>
          </template>
          <template v-else>
            <img v-if="shop.cover" class="sp__card-pic" :src="shop.cover" alt="" loading="lazy" decoding="async">
            <p class="sp__card-title">{{ shop.title }}</p>
            <p class="sp__card-note">{{ shop.price }} 元 · 剩余 {{ shop.num }}</p>
          </template>
        </div>

        <div v-if="post" class="sp__card">
          <template v-if="post.gone">
            <p class="sp__card-title">帖子不存在</p>
            <p class="sp__card-note">该帖子已被删除或数据缺失！</p>
          </template>
          <template v-else>
            <NuxtLink class="sp__card-title" :to="`/post/${post.id}`">{{ post.title || '查看论坛帖子' }}</NuxtLink>
            <p class="sp__card-note">论坛帖子分享</p>
          </template>
        </div>

        <div v-if="fwd" class="sp__fwd">
          <template v-if="!fwd.id">
            <p class="sp__fwdtext">该动态已被删除！</p>
          </template>
          <template v-else>
            <div
              class="sp__fwd-link"
              role="link"
              tabindex="0"
              @click="openForward"
              @keydown.enter.prevent="openForward"
            >
              <p class="sp__fwdwho">@{{ fwd.name }}：</p>
              <div class="sp__fwdtext" v-html="fwd.html"></div>
              <div v-if="fwd.pics.length" class="sp__fwd-pics">
                <img v-for="(src, i) in fwd.pics.slice(0, 9)" :key="src + i" :src="src" alt="转发配图" loading="lazy" decoding="async">
              </div>
            </div>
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
          <NuxtLink v-if="isSelf" class="mlist__actbtn" :to="`/space/compose?postType=edit&id=${id}`">编辑</NuxtLink>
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
          <button v-if="answerTo" class="mlist__actbtn nowrap" type="button" @click="answerTo = null">
            取消回复 {{ answerName }}
          </button>
        </div>
        <textarea
          ref="inputEl"
          v-model="draft"
          class="sp__input"
          rows="3"
          :placeholder="placeholder"
          maxlength="500"
        />
        <button class="mlist__actbtn" type="submit" :disabled="sending || !draft.trim()">{{ submitLabel }}</button>
      </form>

      <h2 class="mlist__subtitle">{{ replyTitle }}</h2>
      <ul v-if="replyList.length" class="sp__replies">
        <SpaceReplyItem
          v-for="r in replyList"
          :key="r.id"
          :item="r"
          :names="spaceNames"
          :actions="actionsOf(r)"
          @like="likeItem(r)"
          @reply="startAnswer(r)"
          @act="key => onAct(key, r)"
        />
      </ul>
      <p v-else class="mlist__state">{{ replyLoaded ? '暂时没有消息' : '正在取回复…' }}</p>
      <button v-if="!replyDone" class="mlist__more" :disabled="replyLoading" @click="replyMore()">
        {{ replyLoading ? '加载中…' : '加载更多回复' }}
      </button>

      <h2 class="mlist__subtitle">{{ forwardTitle }}</h2>
      <ul v-if="forwardList.length" class="sp__replies">
        <SpaceReplyItem
          v-for="f in forwardList"
          :key="f.id"
          :item="f"
          :names="spaceNames"
          :actions="[]"
          @like="likeItem(f)"
          @reply="startAnswer(f)"
        />
      </ul>
      <p v-else class="mlist__state">{{ forwardLoaded ? '暂时还没有人转发' : '正在取转发…' }}</p>
      <button v-if="!forwardDone" class="mlist__more" :disabled="forwardLoading" @click="forwardMore()">
        {{ forwardLoading ? '加载中…' : '加载更多转发' }}
      </button>
    </template>
  </main>
</template>