<script setup lang="ts">
import { userReportTo } from '~/utils/reportLink'
import { collectMentionUids } from '~/utils/mention'

/* 用户主页互跳时组件实例会被复用：按路径重建，否则列表仍是上一个用户 */
definePageMeta({ key: route => route.path })

const route = useRoute()
const uid = Number(route.params.uid)
if (!Number.isFinite(uid) || uid <= 0) {
  throw createError({ statusCode: 404, statusMessage: '这个用户不存在' })
}

const space = await useUserSpace(uid)
const badges = useUserBadges()
const spaceNames = ref<Record<string, string>>({})
const postNames = ref<Record<string, string>>({})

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

async function hydrateSpaceNames() {
  const uids = collectMentionUids(spaces.value.flatMap((item) => [item.text, item.forwardJson?.text]))
  if (!uids.length) {
    spaceNames.value = {}
    return
  }
  await badges.ensure(uids)
  spaceNames.value = Object.fromEntries(uids.map((id) => [String(id), badges.displayName(id)]))
}
await hydrateSpaceNames()
watch(
  () => spaces.value.map((item) => `${item.text || ''}|${item.forwardJson?.text || ''}`).join('||'),
  () => void hydrateSpaceNames()
)

async function hydratePostNames() {
  const uids = collectMentionUids(posts.value.map((item) => item.text))
  if (!uids.length) {
    postNames.value = {}
    return
  }
  await badges.ensure(uids)
  postNames.value = Object.fromEntries(uids.map((id) => [String(id), badges.displayName(id)]))
}
await hydratePostNames()
watch(() => posts.value.map((item) => item.text).join('|'), () => void hydratePostNames())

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

useHead(() => ({ title: displayName.value + ' · ViceTable' }))
</script>

<template>
  <main class="us">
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
        <PostCard v-for="p in posts" :key="'p' + p.id" :post="p" :names="postNames" />
      </div>
      <div v-else-if="tab === 'space' && spaces.length" class="us-spaces">
        <SpaceItem v-for="s in spaces" :key="'s' + s.id" :item="s" :names="spaceNames" />
      </div>
      <p v-else class="empty">{{ emptyText }}</p>

      <p v-if="hasMore" class="us-list__more">
        <button class="us-btn nowrap" type="button" :disabled="moreBusy" @click="loadMore">{{ moreLabel }}</button>
      </p>
      <p v-if="note" class="us-note">{{ note }}</p>
    </section>
  </main>
</template>
