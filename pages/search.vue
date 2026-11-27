<template>
  <main>
    <section class="page-head">
      <div class="container">
        <p class="crumb"><NuxtLink to="/">首页</NuxtLink> / 搜索</p>
        <h1>{{ q ? '搜「' + q + '」' : '搜一帖' }}</h1>
        <form class="search" @submit.prevent="go">
          <label class="visually-hidden" for="q">关键词</label>
          <input id="q" v-model="keyword" name="q" type="search" placeholder="插件、Leonida、开服、FiveM" />
          <button class="pill pill--fill" type="submit">找</button>
        </form>
        <p v-if="q" class="page-head__meta">
          <span>{{ total }} 条</span>
          <span>按标题搜</span>
        </p>
      </div>
    </section>

    <section v-if="q" class="section section--feed">
      <div class="container">
        <div v-if="hits.length" class="pcs">
          <PostCard v-for="p in hits" :key="'p' + p.id" :post="p" />
        </div>
        <p v-else class="empty">没搜到。换个说法，或者<NuxtLink to="/#circles">直接翻圈子</NuxtLink>。</p>
      </div>
    </section>

    <section v-else class="section section--feed">
      <div class="container">
        <p class="empty">输入一个词：插件、地图、开服、罪恶城都行。</p>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import type { StarList, StarPost } from '~/types/starpro'

const route = useRoute()
const router = useRouter()
const api = useBff()
const q = computed(() => String(route.query.q || '').trim())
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

// 与 App pages/contents/search.vue:739-746 同款：postList + searchKey + order=created。
// 注意 searchKey 是后端标题匹配（正文不参与），不是本地过滤。
const { data } = await useAsyncData(
  () => 'search-' + q.value,
  async () => {
    if (!q.value) return { posts: [] as StarPost[], total: 0 }
    const res = await api.get<StarList<StarPost>>('/SProForum/postList', {
      searchParams: JSON.stringify({ status: '1' }),
      limit: 15,
      page: 1,
      order: 'created',
      searchKey: q.value
    })
    return { posts: res?.code === 1 ? res.data : [], total: res?.total ?? 0 }
  },
  { watch: [q] }
)

const hits = computed(() => data.value?.posts ?? [])
const total = computed(() => data.value?.total ?? 0)

useHead(() => ({
  title: q.value ? '搜「' + q.value + '」· ViceTable' : '搜索 · ViceTable',
  meta: [{ name: 'robots', content: q.value ? 'noindex' : 'index' }]
}))
</script>
