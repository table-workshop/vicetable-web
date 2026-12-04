<script setup lang="ts">
/**
 * 帖子详情页。只负责编排：取数在 `usePostDetail`，派生在 `utils/postView.ts`，
 * 每类动作各有一个 composable，每块界面各有一个 `components/post/*` 组件。
 * 对齐基准是 App `pages/forum/info.vue` + `pages/components/postCommentItem.vue`；
 * 后端有问题只报告，不在前端补逻辑或绕开（见 User 约束）。
 */
import type { StarSectionDetail } from '~/types/starpro'
import { REWARD_TIERS } from '~/composables/usePostReward'
import { richToText } from '~/utils/richText'
import { collectMentionUids, userDisplayNameOr } from '~/utils/mention'
import { formatDate, formatNumber, levelOf, localOf } from '~/utils/formatApp'
import { initialUpper } from '~/utils/text'
import { bodyHtmlOf, hasInlineVideo, leadImageOf, mentionNamesOf, pageGate, postVideoOf, purviewOf } from '~/utils/postView'
import { postReportTo } from '~/utils/reportLink'

/* 帖子之间互跳时组件实例会被复用：按路径重建，否则 id 仍是上一帖 */
definePageMeta({ key: route => route.path })

const route = useRoute()
const id = Number(route.params.id)
if (!Number.isFinite(id) || id <= 0) {
  throw createError({ statusCode: 404, statusMessage: '帖子不存在' })
}
const auth = useAuth()
const feedback = useFeedback()

const detail = await usePostDetail(id)
const { post, comments, total, rewards, rewardTotal, tipRate, app, shopList, adList, purviews, commented, error, refresh, myUid } = detail

// 取数整体失败（网络 / 上游 5xx）与「帖子不存在」要分开：前者 502，后者 404
if (!post.value && error.value) {
  throw createError({ statusCode: 502, statusMessage: '帖子没取回来' })
}
if (!post.value) {
  throw createError({ statusCode: 404, statusMessage: '帖子不存在' })
}

const logged = computed(() => auth.logged)
const me = computed(() => auth.user)
const isAuthor = computed(() => !!post.value && myUid.value > 0 && myUid.value === Number(post.value.userJson?.uid || post.value.authorId || 0))
const isVip = computed(() => Number(me.value?.isvip || 0) > 0)
const section = computed<StarSectionDetail | null>(() => detail.section.value)
const group = computed(() => String(me.value?.groupKey || ''))
/** 站点管理员在 effectivePurview 里直接算 5，所以 purview 要带上 group */
const purview = computed(() => purviewOf(purviews.value, post.value?.section, group.value))
const fromUser = computed(() => route.query.from === 'user')
const fromSearch = computed(() => route.query.from === 'search')
const fromMessages = computed(() => route.query.from === 'messages')
const fromMePosts = computed(() => route.query.from === 'me-posts')
const fromFollow = computed(() => route.query.from === 'follow')
const fromFollowMe = computed(() => route.query.from === 'follow-me')
const fromMeFollows = computed(() => route.query.from === 'me-follows')
const fromMarks = computed(() => route.query.from === 'me-marks')
const authorName = computed(() => userDisplayNameOr(post.value?.userJson))
const authorUid = computed(() => Number(post.value?.userJson?.uid || post.value?.authorId || 0))
const crumbs = computed(() => {
  if (fromMessages.value) {
    return [
      { label: '首页', to: '/' },
      { label: '消息', to: '/messages/inbox' },
      { label: post.value?.title || '帖子' }
    ]
  }
  if (fromSearch.value) {
    return [
      { label: '首页', to: '/' },
      { label: '搜索', to: '/search' },
      { label: post.value?.title || '帖子' }
    ]
  }
  if (fromUser.value) {
    return [
      { label: '首页', to: '/' },
      { label: authorName.value, to: authorUid.value ? `/user/${authorUid.value}` : undefined },
      { label: '帖子' },
      { label: post.value?.title || '帖子' }
    ]
  }
  if (fromMePosts.value) {
    return [
      { label: '首页', to: '/' },
      { label: '我的', to: '/me' },
      { label: '我的帖子', to: '/me/posts' },
      { label: post.value?.title || '帖子' }
    ]
  }
  if (fromMarks.value) {
    return [
      { label: '首页', to: '/' },
      { label: '我的', to: '/me' },
      { label: '我的收藏', to: '/me/marks' },
      { label: post.value?.title || '帖子' }
    ]
  }
  if (fromMeFollows.value) {
    return [
      { label: '首页', to: '/' },
      { label: '我的', to: '/me' },
      { label: '我的关注', to: '/me/follows' },
      { label: authorName.value, to: authorUid.value ? `/user/${authorUid.value}?from=me-follows` : undefined },
      { label: post.value?.title || '帖子' }
    ]
  }
  if (fromFollowMe.value) {
    return [
      { label: '首页', to: '/' },
      { label: '我的', to: '/me' },
      { label: '关注动态', to: '/follow?from=me' },
      { label: post.value?.title || '帖子' }
    ]
  }
  if (fromFollow.value) {
    return [
      { label: '首页', to: '/' },
      { label: '关注动态', to: '/follow' },
      { label: post.value?.title || '帖子' }
    ]
  }
  return section.value
    ? [{ label: '首页', to: '/' }, { label: '圈子', to: '/sections' }, { label: section.value.name, to: `/section/${section.value.id}` }, { label: post.value?.title || '帖子' }]
    : [{ label: '首页', to: '/' }, { label: '圈子', to: '/sections' }, { label: post.value?.title || '帖子' }]
})

const badges = useUserBadges()
const authorHref = computed(() => `/user/${authorUid.value || 0}?from=post`)
const authorInitial = computed(() => initialUpper(post.value?.userJson?.name))
const authorLevel = computed(() => levelOf(post.value?.userJson?.experience))
const authorVerified = computed(() => {
  const direct = Number(post.value?.userJson?.lvrz || post.value?.lvrz || 0)
  return direct > 0 || Number(badges.info(authorUid.value)?.lvrz || 0) > 0
})
const authorVerifiedName = computed(
  () => post.value?.userJson?.lvrzName || badges.info(authorUid.value)?.lvrzName || ''
)
const authorLocal = computed(() => localOf(post.value?.userJson?.local))
const authorIntro = computed(() => String(post.value?.userJson?.introduce || '').trim())
const mentionNames = ref<Record<string, string>>({})
/** 帖子和评论里被 @ 的人不一定出现在评论作者里，按 uid 补 userInfo */
const mentionUids = computed(() =>
  collectMentionUids([post.value?.text, ...comments.value.map((comment) => comment.text)])
)
async function hydrateMentionNames() {
  const uids = mentionUids.value
  const ensureUids = [authorUid.value, ...uids]
  if (ensureUids.some((uid) => uid > 0)) await badges.ensure(ensureUids)
  if (!uids.length) {
    mentionNames.value = {}
    return
  }
  mentionNames.value = Object.fromEntries(uids.map((uid) => [String(uid), badges.displayName(uid)]))
}
await hydrateMentionNames()
watch(() => mentionUids.value.join(','), () => void hydrateMentionNames())

const names = computed(() => ({ ...mentionNamesOf(comments.value, post.value, me.value), ...mentionNames.value }))
const lead = computed(() => leadImageOf(post.value))
/** App 端视频帖可能只有顶层 videos、正文为空；正文已有占位图时交给 renderRich，避免重复 */
const fallbackVideo = computed(() => (hasInlineVideo(post.value) ? null : postVideoOf(post.value)))
/** 刚在本页发过评论：立刻解锁 [hide]，不必整页重取十来个接口 */
const commentedLocally = ref(false)
const isComment = computed(() => commented.value || commentedLocally.value)

const richOpts = computed(() => ({
  commented: isComment.value,
  isVip: isVip.value,
  isAuthor: isAuthor.value,
  purview: purview.value,
  names: names.value
}))

const bodyHtml = computed(() => bodyHtmlOf(post.value, lead.value, richOpts.value))
const gate = computed(() =>
  pageGate({
    section: section.value,
    isAuthor: isAuthor.value,
    purview: purview.value,
    logged: logged.value,
    me: me.value
  })
)

const shopApi = usePostShop({
  id,
  post,
  shopList,
  logged,
  feedback,
  rich: {
    isComment: isComment,
    isVip,
    isAuthor,
    purview,
    names
  }
})

const like = usePostLikeMark({ id, post, logged, busy: feedback.busy, note: feedback.note })
const reward = usePostReward({ id, app, tipRate, logged, busy: feedback.busy, note: feedback.note, refresh })
const share = usePostShare({ id, post, app, note: feedback.note })
const follow = usePostFollow({ id, post, logged, busy: feedback.busy, note: feedback.note })
const admin = usePostAdmin({ id, post, isAuthor, purview, group, feedback, refresh })

/** 广告位：App 取第一条带图横幅，没有就不占位 */
const adBanner = computed(() => adList.value.find((a) => !!a.img) ?? null)

/** 菜单里的两条跳转：编辑回发帖页（compose 认 ?id=），举报去私聊管理员页 */
const editTo = computed(() => `/compose?id=${id}`)
const reportTo = computed(() => postReportTo(id, post.value))

// 付费阅读：登录且帖子挂了商品才查「买过没有」，买过再取正文
watch(
  [shopApi.shop, logged],
  () => {
    if (shopApi.shop.value && logged.value) void shopApi.checkBought()
  },
  { immediate: true }
)

useHead(() => ({
  title: post.value?.title ? post.value.title + ' · ViceTable' : '帖子 · ViceTable',
  meta: [{ name: 'description', content: richToText(post.value?.text || '').slice(0, 120) }]
}))
</script>

<template>
  <main v-if="post" class="pd">
    <div class="container pd__inner">
      <PageCrumb :items="crumbs" />

      <div class="pd__layout">
        <div class="pd__main">
          <article class="pd__article">
        <PostHeader
          :post="post"
          :lead-image="lead"
          :video="fallbackVideo"
          :is-author="isAuthor"
          :busy="feedback.busy.value"
          :follow-label="follow.followLabel.value"
          @follow="follow.toggleFollow"
        />

        <PostBody :gate="gate" :html="bodyHtml" />

        <PostShop
          :item="shopApi.shop.value"
          :bought="shopApi.shopBought.value"
          :vip-on="shopApi.shopVipOn.value"
          :vip-price="shopApi.shopVipPrice.value"
          :currency-name="reward.currencyName.value"
          :busy="feedback.busy.value"
          :html="shopApi.shopHtml.value"
          :pulled="shopApi.shopPulled.value"
          :pulling="shopApi.shopPulling.value"
          @buy="shopApi.buy"
          @retry="shopApi.pull"
        />

        <PostTipRow v-if="rewards.length" :rewards="rewards" :total="rewardTotal" />

        <PostActionBar
          :liked="like.liked.value"
          :marked="like.marked.value"
          :likes="like.likes.value"
          :marks="like.marksNum.value"
          :tipping-on="reward.tippingOn.value"
          :share-on="share.shareOn.value"
          :section-id="post.section"
          :views="Number(post.views || 0)"
          :menu-count="admin.menuCount.value"
          :admin-count="admin.adminCount.value"
          :busy="feedback.busy.value"
          @like="like.toggleLike"
          @mark="like.toggleMark"
          @reward="reward.rewardOpen.value = !reward.rewardOpen.value"
          @share="share.shareOpen.value = !share.shareOpen.value"
          @menu="admin.menuOpen.value = !admin.menuOpen.value"
        />

        <PostAdminPanel
          v-if="admin.menuOpen.value"
          :flags="admin.flags.value"
          :edit-to="editTo"
          :report-to="reportTo"
          :isrecommend="Number(post.isrecommend || 0)"
          :is-top="Number(post.isTop || 0)"
          :isswiper="Number(post.isswiper || 0)"
          :status="Number(post.status || 0)"
          :busy="feedback.busy.value"
          @recommend="admin.moderate('postRecommend', admin.callback.value.recommend, '确定要切换加精状态吗？')"
          @section-top="admin.moderate('postTop', admin.callback.value.sectionTop, '确定要切换板块置顶吗？')"
          @global-top="admin.moderate('postTop', admin.callback.value.globalTop, '确定要切换全局置顶吗？')"
          @swiper="admin.moderate('postSwiper', admin.callback.value.swiper, '确定要切换轮播吗？')"
          @lock="admin.moderate('postLock', admin.callback.value.lock, '确定要切换锁定状态吗？')"
          @remove="admin.moderate('postDelete', undefined, '确定要删除该帖子吗')"
        />

        <PostRewardPanel
          v-if="reward.rewardOpen.value"
          :tiers="REWARD_TIERS"
          :num="reward.rewardNum.value"
          :fee="reward.rewardFee.value"
          :receive="reward.authorReceive.value"
          :currency-name="reward.currencyName.value"
          :busy="feedback.busy.value"
          @pick="(n) => (reward.rewardNum.value = n)"
          @send="reward.sendReward"
        />

        <PostSharePanel
          v-if="share.shareOpen.value"
          :share-url="share.shareUrl.value"
          :title="post.title || ''"
          @copy="share.copyShare"
        />

        <p v-if="feedback.note.value" class="pd__note">{{ feedback.note.value }}</p>

        <PostAdSlot :ad="adBanner" />
          </article>

          <PostComments
            :id="id"
            :author-uid="authorUid"
            :my-uid="myUid"
            :logged="logged"
            :purview="purview"
            :group="group"
            :names="names"
            :initial="{ comments, total }"
            :feedback="feedback"
            @changed="commentedLocally = true"
          />
        </div>

        <aside class="pd__rail" aria-label="帖子信息">
          <section class="pd-rail__card pd-rail__author">
            <p class="pd-rail__eyebrow"><AppIcon name="user" :size="14" />作者</p>
            <NuxtLink class="pd-rail__person" :to="authorHref">
              <span class="pd-rail__ava">
                <img v-if="post.userJson?.avatar" :src="post.userJson.avatar" :alt="`${authorName} 的头像`">
                <span v-else class="pd-rail__ava-t" aria-hidden="true">{{ authorInitial }}</span>
                <UserVerifyBadge v-if="authorVerified" :verified-name="authorVerifiedName" />
              </span>
              <span class="pd-rail__person-body">
                <span class="pd-rail__name">{{ authorName }}</span>
                <span class="pd-rail__sub">UID：{{ authorUid || '—' }}<template v-if="authorLocal"> · {{ authorLocal }}</template></span>
              </span>
            </NuxtLink>
            <p v-if="authorIntro" class="pd-rail__intro">{{ authorIntro }}</p>
            <div class="pd-rail__person-foot">
              <UserBadges :level="authorLevel" :vip="post.userJson?.isvip" />
              <NuxtLink class="pd-rail__textlink" :to="authorHref">查看主页<AppIcon name="chevron" :size="13" /></NuxtLink>
            </div>
          </section>

          <section class="pd-rail__card">
            <p class="pd-rail__eyebrow"><AppIcon name="flame" :size="14" />互动数据</p>
            <div class="pd-rail__stats">
              <div><b>{{ formatNumber(like.likes.value) }}</b><span>点赞</span></div>
              <div><b>{{ formatNumber(total) }}</b><span>评论</span></div>
              <div><b>{{ formatNumber(like.marksNum.value) }}</b><span>收藏</span></div>
              <div><b>{{ formatNumber(Number(post.views || 0)) }}</b><span>浏览</span></div>
            </div>
          </section>

          <section class="pd-rail__card">
            <p class="pd-rail__eyebrow"><AppIcon name="file" :size="14" />帖子信息</p>
            <dl class="pd-rail__facts">
              <div><dt>圈子</dt><dd>
                <NuxtLink v-if="section" :to="`/section/${section.id}`">{{ section.name }}</NuxtLink>
                <span v-else>未归类</span>
              </dd></div>
              <div><dt>发布</dt><dd>{{ formatDate(post.created) }}</dd></div>
              <div><dt>编号</dt><dd>#{{ post.id }}</dd></div>
            </dl>
          </section>

          <section class="pd-rail__card">
            <p class="pd-rail__eyebrow"><AppIcon name="compass" :size="14" />继续逛逛</p>
            <div class="pd-rail__links">
              <NuxtLink v-if="section" :to="`/section/${section.id}`"><AppIcon name="grid" :size="15" /><span>返回圈子</span><AppIcon name="chevron" :size="13" /></NuxtLink>
              <NuxtLink to="/moments"><AppIcon name="comment" :size="15" /><span>全站动态</span><AppIcon name="chevron" :size="13" /></NuxtLink>
              <NuxtLink to="/search"><AppIcon name="search" :size="15" /><span>搜索更多</span><AppIcon name="chevron" :size="13" /></NuxtLink>
            </div>
          </section>
        </aside>
      </div>
    </div>
  </main>
</template>
