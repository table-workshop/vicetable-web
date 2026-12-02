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
  tab,
  tabs,
  hasMore,
  emptyText,
  moreBusy,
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
  note,
  pickTab,
  loadMore,
  toggleFollow,
  copyName,
  copyUid
} = space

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
const moreLabel = computed(() => (moreBusy.value ? '正在取' : '再看一些'))
const reportTo = computed(() => userReportTo(uid, displayName.value))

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
  <main class="us">
    <UserCover
      :crumbs="crumbs"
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
      @copy="copyUid"
      @copy-name="copyName"
    />

    <UserActions
      :my-self="isSelf"
      :followed="followed"
      :busy="busy"
      :peer-uid="uid"
      :peer-name="displayName"
      :report-to="reportTo"
      @follow="toggleFollow"
    />

    <section class="us-list">
      <UserTabs :tabs="tabs" :active="tab" @pick="pickTab" />

      <div v-if="tab === 'post' && posts.length" class="pcs">
        <PostCard v-for="p in posts" :key="'p' + p.id" :post="p" :names="postNames" :origin="contentOrigin" />
      </div>
      <div v-else-if="tab === 'space' && spaces.length" class="us-spaces">
        <SpaceItem v-for="s in spaces" :key="'s' + s.id" :item="s" :names="spaceNames" :origin="contentOrigin" />
      </div>
      <p v-else class="empty">{{ emptyText }}</p>

      <p v-if="hasMore" class="us-list__more">
        <button class="us-btn nowrap" type="button" :disabled="moreBusy" @click="loadMore">{{ moreLabel }}</button>
      </p>
      <p v-if="note" class="us-note">{{ note }}</p>
    </section>
  </main>
</template>
