<template>
  <main class="mlist mlist--follow">
    <PageCrumb :items="crumb" />
    <header class="mlist__head">
      <h1 class="mlist__title">关注动态</h1>
      <NuxtLink class="mlist__act" to="/sections">
        <AppIcon name="grid" :size="15" />
        <span>找圈子</span>
      </NuxtLink>
    </header>

    <div class="page-feed">
      <div class="page-feed__main">
        <p class="ff-lead">你关注的人发布的主题、动态和回复，按时间倒序。</p>

        <p v-if="loading && !loaded" class="mlist__state">正在取…</p>
        <p v-else-if="!items.length && note" class="mlist__state">{{ note }}</p>
        <p v-else-if="loaded && !items.length" class="mlist__state">
          {{ following ? '你关注的人还没有发布内容' : '你还没有关注任何人' }}
        </p>

        <ul v-if="items.length" class="ff-list">
          <li v-for="item in items" :key="item.key" class="ff-card" :class="`ff-card--${item.kind}`">
            <PostCard v-if="item.kind === 'post'" :post="item.post" :names="names" :origin="origin" />
            <FollowSpace v-else-if="item.kind === 'space'" :item="item" :names="names" :origin="origin" />
            <FollowComment v-else :item="item" :names="names" :origin="origin" />
          </li>
        </ul>

        <button v-if="items.length && !done" class="mlist__more nowrap" type="button" :disabled="loading" @click="more">
          {{ loading ? '正在加载' : '加载更多' }}
        </button>
        <p v-if="items.length && note" class="mlist__note">{{ note }}</p>
      </div>

      <FeedRail mode="follow" />
    </div>
  </main>
</template>

<script setup lang="ts">
import type { FollowFeedItem } from '~/types/follow'
import { collectMentionUids } from '~/utils/mention'

definePageMeta({ middleware: 'auth' })

const { items, loading, done, loaded, note, more, reload, following } = useFollowFeed()
const route = useRoute()
const fromMe = computed(() => route.query.from === 'me')
const origin = computed(() => (fromMe.value ? 'follow-me' : 'follow'))
const crumb = computed(() => fromMe.value
  ? [
      { label: '首页', to: '/' },
      { label: '我的', to: '/me' },
      { label: '关注动态' }
    ]
  : [{ label: '首页', to: '/' }, { label: '关注动态' }])
const badges = useUserBadges()
const names = ref<Record<string, string>>({})

function textOf(item: FollowFeedItem): string {
  if (item.kind === 'post') return item.post.text || ''
  if (item.kind === 'space') return [item.space.text, item.space.forwardJson?.text].filter(Boolean).join(' ')
  return [item.comment.text, item.comment.parentJson && typeof item.comment.parentJson === 'object' ? item.comment.parentJson.text : ''].filter(Boolean).join(' ')
}

async function hydrateNames() {
  const uids = collectMentionUids(items.value.map(textOf))
  if (!uids.length) {
    names.value = {}
    return
  }
  await badges.ensure(uids)
  names.value = Object.fromEntries(uids.map((uid) => [String(uid), badges.displayName(uid)]))
}

watch(() => items.value.map(textOf).join('|'), () => void hydrateNames())

await reload()
await hydrateNames()

useHead({ title: '关注动态 · ViceTable' })
</script>
