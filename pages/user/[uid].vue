<script setup lang="ts">
import { userReportTo } from '~/utils/reportLink'

/* 用户主页互跳时组件实例会被复用：按路径重建，否则列表仍是上一个用户 */
definePageMeta({ key: route => route.path })

const route = useRoute()
const uid = Number(route.params.uid)
const fromMeFollows = computed(() => route.query.from === 'me-follows')
const source = computed(() => (typeof route.query.from === 'string' ? route.query.from : ''))
const contentOrigin = computed(() => (fromMeFollows.value ? 'me-follows' : 'user'))
if (!Number.isFinite(uid) || uid <= 0) {
  throw createError({ statusCode: 404, statusMessage: '这个用户不存在' })
}

const space = await useUserSpace(uid)

const {
  profile,
  posts,
  spaces,
  postTotal,
  spaceTotal,
  totalCount,
  totalPages,
  page,
  pageBusy,
  tab,
  tabs,
  emptyText,
  isSelf,
  followed,
  busy,
  displayName,
  initial,
  intro,
  cover,
  vipOn,
  verified,
  realName,
  customize,
  groupLabel,
  gender,
  local,
  lastActive,
  note,
  pickTab,
  goPage,
  toggleFollow,
  copyName,
  copyUid
} = space

const paging = ref(false)
let pagingStarted = 0
let pagingTimer: ReturnType<typeof setTimeout> | undefined

function schedulePagingStop(minimum = 520) {
  if (pagingTimer) clearTimeout(pagingTimer)
  const wait = Math.max(0, minimum - (Date.now() - pagingStarted))
  pagingTimer = setTimeout(() => { paging.value = false }, wait)
}

function startPaging() {
  if (pagingTimer) clearTimeout(pagingTimer)
  paging.value = true
  pagingStarted = Date.now()
  // 请求异常时也不会把提示卡死
  schedulePagingStop(1200)
}

watch(pageBusy, (busy) => {
  if (!busy && paging.value) schedulePagingStop(520)
})

onBeforeUnmount(() => {
  if (pagingTimer) clearTimeout(pagingTimer)
})

async function changePage(next: number) {
  if (pageBusy.value || next === page.value) return
  startPaging()
  await goPage(next)
}

const { names: spaceNames, hydrate: hydrateSpaceNames } = useSpaceMentionNames(() => spaces.value)
const { names: postNames, hydrate: hydratePostNames } = usePostMentionNames(() => posts.value)
await Promise.all([hydrateSpaceNames(), hydratePostNames()])

if (!profile.value && space.error.value) {
  throw createError({ statusCode: 502, statusMessage: '这个用户取不到' })
}
if (!profile.value) {
  throw createError({ statusCode: 404, statusMessage: '这个用户不存在' })
}

const avatar = computed(() => String(profile.value?.avatar || ''))
const experience = computed(() => Number(profile.value?.experience || 0))
const fanNum = computed(() => Number(profile.value?.fanNum || 0))
const followNum = computed(() => Number(profile.value?.followNum || 0))
const likeNum = computed(() => Number(profile.value?.likeNum || 0))
const verifiedName = computed(() => String(profile.value?.lvrzName || '已认证'))
const reportTo = computed(() => userReportTo(uid, displayName.value))
const pagerLabel = computed(() => (tab.value === 'post' ? '条帖子' : '条动态'))

/** 用户页本身也保留入口：榜单、搜索、圈子成员、聊天、关注列表、我的关注。 */
const crumbs = computed(() => {
  const home = { label: '首页', to: '/' }
  const trail = (() => {
    switch (source.value) {
      case 'rank-users':
        return [home, { label: '圈子', to: '/sections' }, { label: '榜单', to: '/rank' }, { label: '用户榜', to: '/rank/users' }]
      case 'sections':
        return [home, { label: '圈子', to: '/sections' }]
      case 'moments':
        return [home, { label: '动态', to: '/moments' }]
      case 'post':
        return [home, { label: '圈子', to: '/sections' }, { label: '帖子' }]
      case 'space':
        return [home, { label: '动态', to: '/moments' }]
      case 'search':
        return [home, { label: '搜索', to: '/search' }]
      case 'chat':
      case 'messages':
        return [home, { label: '消息', to: '/messages/inbox' }]
      case 'follow':
        return [home, { label: '关注动态', to: '/follow' }]
      case 'follow-me':
        return [home, { label: '我的', to: '/me' }, { label: '关注动态', to: '/follow?from=me' }]
      case 'me-follows':
        return [home, { label: '我的', to: '/me' }, { label: '我的关注', to: '/me/follows' }]
      case 'me-fans':
        return [home, { label: '我的', to: '/me' }, { label: '粉丝列表', to: '/me/fans' }]
      case 'me-sellorders':
        return [home, { label: '我的', to: '/me' }, { label: '我的店铺', to: '/me/shop' }, { label: '售出的订单', to: '/me/sellorders' }]
      case 'shop':
        return [home, { label: '商城', to: '/shop' }]
      case 'me':
        return [home, { label: '我的', to: '/me' }]
      default:
        return [home, { label: '用户' }]
    }
  })()
  return [...trail, { label: displayName.value }]
})

useHead(() => ({ title: displayName.value + ' · ViceTable' }))
</script>

<template>
  <main class="up">
    <PageCrumb class="up-crumb" :items="crumbs" />

    <UserCover
      :name="displayName"
      :initial="initial"
      :avatar="avatar"
      :cover="cover"
      :intro="intro"
      :uid="profile?.uid || uid"
      :vip-on="vipOn"
      :verified="verified"
      :verified-name="verifiedName"
      :real-name="realName"
      :customize="customize"
      :group-label="groupLabel"
      :gender="gender"
      :local="local"
      :experience="experience"
      :fan-num="fanNum"
      :follow-num="followNum"
      :like-num="likeNum"
      :last-active="lastActive"
      @copy="copyUid"
      @copy-name="copyName"
    >
      <template #actions>
        <UserActions
          :my-self="isSelf"
          :followed="followed"
          :busy="busy"
          :peer-uid="uid"
          :peer-name="displayName"
          :report-to="reportTo"
          @follow="toggleFollow"
        />
      </template>
    </UserCover>

    <div class="up-layout">
      <section id="user-content" class="up-main" aria-label="用户内容">
        <UserTabs :tabs="tabs" :active="tab" :loading="paging" @pick="pickTab" />

        <div class="up-panel" :class="{ 'is-busy': pageBusy || paging }" :aria-busy="pageBusy || paging">
          <div v-if="tab === 'post' && posts.length" class="up-posts">
            <PostCard v-for="p in posts" :key="'p' + p.id" :post="p" :names="postNames" :origin="contentOrigin" />
          </div>
          <div v-else-if="tab === 'space' && spaces.length" class="up-spaces">
            <SpaceItem v-for="s in spaces" :key="'s' + s.id" :item="s" :names="spaceNames" :origin="contentOrigin" />
          </div>
          <div v-else class="up-empty">
            <span class="up-empty__ico"><AppIcon :name="tab === 'post' ? 'comment' : 'compass'" :size="22" /></span>
            <p class="up-empty__title">{{ emptyText }}</p>
            <p class="up-empty__hint">{{ isSelf ? '你的下一次发布，会出现在这里。' : '等 TA 发布新的内容，再回来看看。' }}</p>
            <NuxtLink v-if="isSelf && tab === 'post'" class="up-empty__link" to="/compose">去发帖</NuxtLink>
            <NuxtLink v-else-if="isSelf" class="up-empty__link" to="/space/compose">去发动态</NuxtLink>
          </div>
        </div>

        <UserPager
          :page="page"
          :total-pages="totalPages"
          :total="totalCount"
          :label="pagerLabel"
          :busy="pageBusy || paging"
          @change="changePage"
        />
        <p v-if="note" class="up-note" role="status">{{ note }}</p>
      </section>

      <UserRail
        :uid="profile?.uid || uid"
        :last-active="lastActive"
        :group-label="groupLabel"
        :local="local"
        :gender="gender"
        :real-name="realName"
        :customize="customize"
        :post-total="postTotal"
        :space-total="spaceTotal"
        :active="tab"
        :my-self="isSelf"
        :report-to="reportTo"
        @tab="pickTab"
      />
    </div>
  </main>
</template>
