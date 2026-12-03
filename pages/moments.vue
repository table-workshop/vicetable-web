<template>
  <main class="mlist mlist--moments">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '动态' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">动态</h1>
      <NuxtLink class="mlist__act" to="/space/compose">
        <AppIcon name="plus" :size="15" />
        <span>发动态</span>
      </NuxtLink>
    </header>

    <div class="page-feed">
      <div class="page-feed__main">
        <p class="ff-lead">站点所有用户发布的动态，按时间倒序。</p>

        <p v-if="loading && !loaded" class="mlist__state">正在取…</p>
        <p v-else-if="!items.length && note" class="mlist__state">{{ note }}</p>
        <p v-else-if="loaded && !items.length" class="mlist__state">还没有人发动态。</p>

        <ul v-if="items.length" class="ff-list">
          <li v-for="space in items" :key="space.id" class="ff-card ff-card--space">
            <FollowActor
              v-if="space.userJson"
              :actor="space.userJson"
              action="发布了动态"
              :created="space.created"
              origin="moments"
            />
            <SpaceItem :item="space" :names="names" />
          </li>
        </ul>

        <button v-if="items.length && !done" class="mlist__more" type="button" :disabled="loading" @click="more">
          {{ loading ? '正在加载' : '加载更多' }}
        </button>
        <p v-if="items.length && note" class="mlist__note">{{ note }}</p>
      </div>

      <FeedRail mode="moments" />
    </div>
  </main>
</template>

<script setup lang="ts">
import type { StarList, StarSpace } from '~/types/starpro'

/**
 * 动态：公开的 `SProSpace/spaceList{status:1}`，不带 uid，
 * 因此和用户主页的动态页签不同，这里能看到站点所有人的发布。
 */
const bff = useBff()

const list = usePagedList<StarSpace>({
  key: 'site-moments',
  pageSize: 10,
  fetch: async (page) => {
    const res = await bff.get<StarList<StarSpace>>('/SProSpace/spaceList', {
      searchParams: JSON.stringify({ status: 1 }),
      limit: 10,
      page,
      order: 'created'
    })
    if (res?.code !== 1) return { rows: [], msg: res?.msg || '动态没取回来，待会儿再试' }
    const rows = (Array.isArray(res.data) ? res.data : []).filter((space) => Number(space.onlyMe || 0) !== 1)
    return { rows }
  }
})

const { items, loading, done, loaded, note, more } = list
const { names, hydrate } = useSpaceMentionNames(() => items.value)

await list.reload()
await hydrate()

useHead({
  title: '动态 · ViceTable',
  meta: [{ name: 'description', content: 'ViceTable 罪恶城社区的动态，看看大家正在聊什么。' }]
})
</script>
