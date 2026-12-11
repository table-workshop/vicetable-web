<script setup lang="ts">
import type { StarSpace } from '~/types/starpro'
import { useSpaceDetail } from '~/composables/useSpaceDetail'
import { formatNumber, levelOf, localOf } from '~/utils/formatApp'
import { cachedMentionNames, collectMentionUids, userDisplayName, userDisplayNameOr } from '~/utils/mention'
import { initialUpper } from '~/utils/text'
import { renderRich, commentToText } from '~/utils/richText'
import { shanghaiMinute } from '~/utils/time'
import { spaceCommentReportTo, spaceReportTo } from '~/utils/reportLink'
import { spaceForwardMedia, spaceImagePics, spaceVideo } from '~/utils/spaceMedia'
import { copyText } from '~/utils/clipboard'
import { commentUid } from '~/utils/comment'
import type { SheetAction } from '~/utils/postPermissions'

const route = useRoute()
const requestUrl = useRequestURL()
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
  const author = Number(space.value?.userJson?.uid || space.value?.uid || 0)
  if (!uids.length && !author) {
    mentionNames.value = {}
    return
  }
  await badges.ensure(author ? [...uids, author] : uids)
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

const { open: openPreview } = useImagePreview()
function previewPics(images: string[], index: number) {
  openPreview(images, index)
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
const authorInitial = computed(() => initialUpper(authorName.value))
const authorLevel = computed(() => levelOf(space.value?.userJson?.experience))
const authorVip = computed(() => Number(space.value?.userJson?.isvip || 0) > 0)
const authorVerified = computed(() =>
  Number(space.value?.userJson?.lvrz || badges.info(authorUid.value)?.lvrz || 0) > 0
)
const authorVerifiedName = computed(() =>
  String(space.value?.userJson?.lvrzName || badges.info(authorUid.value)?.lvrzName || '')
)
const authorIntro = computed(() => String(space.value?.userJson?.introduce || '').trim())
const liked = computed(() => Number(space.value?.isLikes || 0) === 1)
const likeCount = computed(() => formatNumber(space.value?.likes))
const replyCount = computed(() => formatNumber(space.value?.reply))
const forwardCount = computed(() => formatNumber(space.value?.forward))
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
const composerEl = ref<HTMLElement | null>(null)
const meName = computed(() => userDisplayNameOr(auth.user))
const meInitial = computed(() => initialUpper(meName.value))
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
  jumpComposer('reply')
}

/** 评论/转发入口都滑到同一个输入框，避免页面来回跳 */
function jumpComposer(next: 'reply' | 'forward') {
  mode.value = next
  nextTick(() => {
    composerEl.value?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    inputEl.value?.focus({ preventScroll: true })
  })
}

async function shareSpace() {
  const link = import.meta.client ? window.location.href : requestUrl.href
  const ok = await copyText(link)
  feedback.note.value = ok ? '动态链接已复制' : '链接没复制成功'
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
    <header class="mlist__head sp__head">
      <div>
        <h1 class="mlist__title">动态</h1>
        <p class="sp__head-sub">一条动态，一段现场。</p>
      </div>
    </header>

    <template v-if="space">
      <div class="sp__layout">
        <article class="sp__main">
          <header class="sp__author">
            <NuxtLink
              v-if="authorUid"
              class="sp__person"
              :to="`/user/${authorUid}?from=space`"
            >
              <span class="sp__avawrap sp__avawrap--lg">
                <img
                  v-if="space.userJson?.avatar"
                  class="sp__avatar"
                  :src="space.userJson.avatar"
                  :alt="`${authorName} 的头像`"
                >
                <span v-else class="sp__avatar sp__avatar--t" aria-hidden="true">{{ authorInitial }}</span>
                <UserVerifyBadge v-if="authorVerified" :verified-name="authorVerifiedName" />
              </span>
              <span class="sp__person-meta">
                <span class="sp__person-name">
                  <b>{{ authorName }}</b>
                  <UserBadges :level="authorLevel" :vip="authorVip" />
                </span>
                <span class="sp__meta">
                  <span>@{{ authorUid }}</span>
                  <span aria-hidden="true">·</span>
                  <time>{{ shanghaiMinute(space.created) }}</time>
                  <template v-if="land">
                    <span aria-hidden="true">·</span>
                    <span class="sp__land">{{ land }}</span>
                  </template>
                </span>
              </span>
            </NuxtLink>
            <div v-else class="sp__person">
              <span class="sp__avawrap sp__avawrap--lg">
                <span class="sp__avatar sp__avatar--t" aria-hidden="true">{{ authorInitial }}</span>
              </span>
              <span class="sp__person-meta">
                <span class="sp__person-name"><b>{{ authorName }}</b></span>
                <span class="sp__meta"><time>{{ shanghaiMinute(space.created) }}</time></span>
              </span>
            </div>
            <button class="sp__iconbtn" type="button" aria-label="复制动态链接" title="复制动态链接" @click="shareSpace">
              <AppIcon name="link" :size="18" />
            </button>
          </header>

          <div class="sp__body">
            <div class="sp__text" v-html="html" />

            <div v-if="video.url" class="sp__media sp__media--video">
              <video :src="video.url" :poster="video.poster || undefined" controls preload="metadata" playsinline />
            </div>

            <div v-if="shownPics.length" class="sp__media">
              <div class="us-space__pics" :class="`us-space__pics--${Math.min(shownPics.length, 9)}`">
                <div v-for="(src, i) in shownPics" :key="src + i" class="us-space__pic">
                  <img :src="src" alt="动态配图" :loading="i === 0 ? undefined : 'lazy'" decoding="async" @click.stop="previewPics(pics, i)">
                </div>
              </div>
            </div>

            <div v-if="article" class="sp__card">
              <template v-if="article.gone">
                <p class="sp__card-title">文章不存在</p>
                <p class="sp__card-note">该文章已被删除或数据缺失！</p>
              </template>
              <template v-else>
                <img v-if="article.cover" class="sp__card-pic" :src="article.cover" alt="" loading="lazy" decoding="async" @click.stop="previewPics([article.cover], 0)">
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
                <img v-if="shop.cover" class="sp__card-pic" :src="shop.cover" alt="" loading="lazy" decoding="async" @click.stop="previewPics([shop.cover], 0)">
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
                  <p class="sp__fwdwho">@{{ fwd.name }}</p>
                  <div class="sp__fwdtext" v-html="fwd.html"></div>
                  <div v-if="fwd.pics.length" class="sp__fwd-pics" :class="`sp__fwd-pics--${Math.min(fwd.pics.length, 9)}`">
                    <img v-for="(src, i) in fwd.pics.slice(0, 9)" :key="src + i" :src="src" alt="转发配图" loading="lazy" decoding="async" @click.stop="previewPics(fwd.pics, i)">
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
          </div>

          <footer class="sp__actions">
            <button class="sp__action" :class="{ 'is-on': liked }" type="button" :disabled="liking" @click="like">
              <AppIcon name="heart" :size="18" :filled="liked" />
              <span>{{ likeCount }}</span>
            </button>
            <button class="sp__action" type="button" @click="jumpComposer('reply')">
              <AppIcon name="comment" :size="18" />
              <span>{{ replyCount }}</span>
            </button>
            <button class="sp__action" type="button" @click="jumpComposer('forward')">
              <AppIcon name="share" :size="18" />
              <span>{{ forwardCount }}</span>
            </button>
            <span class="sp__action-gap" />
            <NuxtLink v-if="isSelf" class="sp__action sp__action--soft" :to="`/space/compose?postType=edit&id=${id}`">
              <AppIcon name="edit" :size="17" />
              <span>编辑</span>
            </NuxtLink>
            <button v-if="isAdmin || isSelf" class="sp__action sp__action--soft sp__action--danger" type="button" @click="remove">
              <AppIcon name="trash" :size="17" />
              <span>删除</span>
            </button>
            <NuxtLink v-else class="sp__action sp__action--soft" :to="reportTo">
              <AppIcon name="shield" :size="17" />
              <span>举报</span>
            </NuxtLink>
          </footer>
          <p v-if="feedback.note" class="sp__note" role="status">{{ feedback.note }}</p>
        </article>

        <aside class="sp__rail" aria-label="动态信息">
          <section class="sp__railcard">
            <p class="sp__eyebrow"><AppIcon name="flame" :size="14" />互动数据</p>
            <div class="sp__stats">
              <div><b>{{ likeCount }}</b><span>点赞</span></div>
              <div><b>{{ replyCount }}</b><span>评论</span></div>
              <div><b>{{ forwardCount }}</b><span>转发</span></div>
            </div>
          </section>

          <section class="sp__railcard">
            <p class="sp__eyebrow"><AppIcon name="clock" :size="14" />发布信息</p>
            <dl class="sp__facts">
              <div><dt>发布时间</dt><dd>{{ shanghaiMinute(space.created) }}</dd></div>
              <div v-if="land"><dt>所在地</dt><dd>{{ land }}</dd></div>
              <div><dt>动态编号</dt><dd>#{{ space.id || id }}</dd></div>
            </dl>
            <p v-if="authorIntro" class="sp__rail-intro">{{ authorIntro }}</p>
          </section>

          <section class="sp__railcard sp__railcard--links">
            <p class="sp__eyebrow"><AppIcon name="compass" :size="14" />继续逛逛</p>
            <NuxtLink to="/moments"><AppIcon name="comment" :size="15" /><span>全站动态</span><AppIcon name="chevron" :size="14" /></NuxtLink>
            <NuxtLink v-if="authorUid" :to="`/user/${authorUid}?from=space`"><AppIcon name="user" :size="15" /><span>作者主页</span><AppIcon name="chevron" :size="14" /></NuxtLink>
            <button type="button" @click="shareSpace"><AppIcon name="link" :size="15" /><span>复制链接</span><AppIcon name="share" :size="14" /></button>
          </section>

          <p class="sp__rail-note"><AppIcon name="shield" :size="13" />友善交流，让每条动态都有回应。</p>
        </aside>
      </div>

      <form ref="composerEl" class="sp__composer" @submit.prevent="submit">
        <div class="sp__composer-head">
          <span class="sp__composer-face">
            <img v-if="auth.user?.avatar" :src="auth.user.avatar" alt="" class="sp__avatar sp__avatar--sm">
            <span v-else class="sp__avatar sp__avatar--sm sp__avatar--t" aria-hidden="true">{{ meInitial }}</span>
          </span>
          <div class="sp__composer-title">
            <b>{{ auth.logged ? meName : '登录后参与互动' }}</b>
            <span>{{ placeholder }}</span>
          </div>
        </div>

        <div class="sp__composer-tools">
          <div class="sp__segmented" role="tablist" aria-label="互动方式">
            <button
              class="sp__segment"
              :class="{ 'is-on': mode === 'reply' }"
              type="button"
              role="tab"
              :aria-selected="mode === 'reply'"
              @click="mode = 'reply'"
            >
              <AppIcon name="comment" :size="15" />评论
            </button>
            <button
              class="sp__segment"
              :class="{ 'is-on': mode === 'forward' }"
              type="button"
              role="tab"
              :aria-selected="mode === 'forward'"
              @click="mode = 'forward'"
            >
              <AppIcon name="share" :size="15" />转发
            </button>
          </div>
          <button v-if="answerTo" class="sp__answer" type="button" @click="answerTo = null">
            回复 {{ answerName }}<AppIcon name="close" :size="13" />
          </button>
        </div>

        <textarea
          ref="inputEl"
          v-model="draft"
          class="sp__input"
          rows="4"
          :placeholder="placeholder"
          maxlength="500"
        />

        <div class="sp__composer-foot">
          <span class="sp__counter">{{ draft.length }} / 500</span>
          <button class="sp__submit" type="submit" :disabled="sending || !draft.trim()">
            <AppIcon name="send" :size="16" />
            {{ submitLabel }}
          </button>
        </div>
      </form>

      <section class="sp__thread">
        <header class="sp__thread-head">
          <h2><AppIcon name="comment" :size="17" />{{ replyTitle }}</h2>
          <button class="sp__zbtn" type="button" @click="jumpComposer('reply')">写评论</button>
        </header>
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
        <p v-else class="sp__empty">{{ replyLoaded ? '还没有评论，来坐第一排。' : '正在取评论…' }}</p>
        <button v-if="!replyDone" class="sp__morebtn" :disabled="replyLoading" @click="replyMore()">
          {{ replyLoading ? '加载中…' : '加载更多评论' }}
        </button>
      </section>

      <section class="sp__thread">
        <header class="sp__thread-head">
          <h2><AppIcon name="share" :size="17" />{{ forwardTitle }}</h2>
          <button class="sp__zbtn" type="button" @click="jumpComposer('forward')">转发动态</button>
        </header>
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
        <p v-else class="sp__empty">{{ forwardLoaded ? '还没有人转发。' : '正在取转发…' }}</p>
        <button v-if="!forwardDone" class="sp__morebtn" :disabled="forwardLoading" @click="forwardMore()">
          {{ forwardLoading ? '加载中…' : '加载更多转发' }}
        </button>
      </section>
    </template>
  </main>
</template>
