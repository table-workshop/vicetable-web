<template>
  <main>
    <section class="page-head">
      <div class="container">
        <p class="crumb"><NuxtLink to="/">首页</NuxtLink> / 搜索</p>
        <h1>{{ q ? '搜「' + q + '」' : '搜索' }}</h1>
        <form class="search" @submit.prevent="go">
          <label class="visually-hidden" for="q">关键词</label>
          <input id="q" v-model="keyword" name="q" type="search" placeholder="搜索一下" />
          <button class="pill pill--fill" type="submit">找</button>
        </form>
        <nav v-if="q" class="search-tabs" aria-label="搜索范围">
          <button
            v-for="t in SEARCH_TABS"
            :key="t.key"
            type="button"
            class="search-tabs__btn"
            :class="{ 'is-on': tab === t.key }"
            @click="tab = t.key"
          >
            {{ t.label }}
          </button>
        </nav>
      </div>
    </section>

    <section v-if="q" class="section section--feed">
      <div class="container">
        <div v-if="cur.loading.value && !cur.loaded.value" class="empty">正在搜…</div>

        <template v-else-if="tab === 'post'">
          <div v-if="posts.items.value.length" class="pcs">
            <PostCard v-for="p in posts.items.value" :key="'p' + p.id" :post="p" />
          </div>
          <p v-else class="empty">暂时没有数据</p>
        </template>

        <template v-else-if="tab === 'space'">
          <div v-if="spaces.items.value.length" class="us-list">
            <SpaceItem v-for="s in spaces.items.value" :key="'s' + s.id" :item="s" />
          </div>
          <p v-else class="empty">暂时没有动态</p>
        </template>

        <template v-else>
          <div v-if="users.items.value.length" class="us-list">
            <UserRow v-for="u in users.items.value" :key="'u' + u.uid" :user="u" />
          </div>
          <p v-else class="empty">暂时没有数据</p>
        </template>

        <div v-if="cur.items.value.length && !cur.done.value" class="more-row">
          <button class="pill" type="button" :disabled="cur.loading.value" @click="cur.more()">
            {{ cur.loading.value ? '正在加载中...' : '加载更多' }}
          </button>
        </div>
      </div>
    </section>

    <section v-else class="section section--feed">
      <div class="container">
        <p class="empty">暂时没有数据</p>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
const route = useRoute()
const router = useRouter()

const { q, tab, posts, spaces, users } = useSearch()
const keyword = ref(q.value)

watch(q, (next) => {
  keyword.value = next
})

/** 站内跳转走客户端路由：整页刷新会把消息面板和页面状态清空 */
function go() {
  const next = keyword.value.trim()
  if (next === q.value) return
  void router.push({ path: '/search', query: next ? { q: next } : {} })
}

const cur = computed(() => (tab.value === 'space' ? spaces : tab.value === 'user' ? users : posts))

if (q.value) await posts.reload()

useHead(() => ({
  title: q.value ? '搜「' + q.value + '」· ViceTable' : '搜索 · ViceTable',
  meta: [{ name: 'robots', content: q.value ? 'noindex' : 'index' }]
}))
</script>