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
import { bodyHtmlOf, leadImageOf, mentionNamesOf, pageGate, purviewOf } from '~/utils/postView'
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
const mentionNames = ref<Record<string, string>>({})
/** 帖子和评论里被 @ 的人不一定出现在评论作者里，按 uid 补 userInfo */
const mentionUids = computed(() =>
  collectMentionUids([post.value?.text, ...comments.value.map((comment) => comment.text)])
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

const names = computed(() => ({ ...mentionNamesOf(comments.value, post.value, me.value), ...mentionNames.value }))
const lead = computed(() => leadImageOf(post.value))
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

      <article class="pd__main">
        <PostHeader
          :post="post"
          :lead-image="lead"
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

        <PostComments
          :id="id"
          :author-uid="Number(post.userJson?.uid || post.authorId || 0)"
          :my-uid="myUid"
          :logged="logged"
          :purview="purview"
          :group="group"
          :names="names"
          :initial="{ comments, total }"
          :feedback="feedback"
          @changed="commentedLocally = true"
        />
      </article>
    </div>
  </main>
</template>
