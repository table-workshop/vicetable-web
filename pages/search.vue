<template>
  <main>
    <section class="page-head">
      <div class="container">
        <p class="crumb"><a href="/">首页</a> / 搜索</p>
        <h1>{{ q ? '搜「' + q + '」' : '搜一帖' }}</h1>
        <form class="search" action="/search" method="get">
          <label class="visually-hidden" for="q">关键词</label>
          <input id="q" name="q" :value="q" type="search" placeholder="插件、Leonida、开服、FiveM" />
          <button class="pill pill--fill" type="submit">找</button>
        </form>
        <p v-if="q" class="page-head__meta">
          <span>{{ hits.length }} 条</span>
          <span>标题与正文里都翻过</span>
        </p>
      </div>
    </section>

    <section v-if="q" class="section section--feed">
      <div class="container">
        <div v-if="hits.length" class="pcs">
          <PostCard v-for="p in hits" :key="'p' + p.id" :post="p" />
        </div>
        <p v-else class="empty">没搜到。换个说法，或者<a href="/#circles">直接翻圈子</a>。</p>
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
import { plainText } from '~/composables/useContentBlocks'

const route = useRoute()
const api = useStarApi()
const q = String(route.query.q || '').trim()

const { data } = await useAsyncData('search-' + q, async () => {
  if (!q) return { posts: [] as StarPost[] }
  // 后端没有全文检索端点（postList 的 search/keyword 参数被忽略），
  // 站点规模还小，先取最近 100 帖在服务端按标题+正文过滤。
  const res = await api.get<StarList<StarPost>>('/SProForum/postList', { limit: 100, page: 1, order: 'created' })
  return { posts: res?.code === 1 ? res.data : [] }
})

const all = computed(() => data.value?.posts ?? [])
const hits = computed(() => {
  const needle = q.toLowerCase()
  if (!needle) return []
  return all.value.filter((p) => {
    const bag = (p.title + ' ' + plainText(p.text || '')).toLowerCase()
    return bag.includes(needle)
  })
})

useHead(() => ({
  title: q ? '搜「' + q + '」· ViceTable' : '搜索 · ViceTable',
  meta: [{ name: 'robots', content: q ? 'noindex' : 'index' }]
}))

function cut(text: string | undefined, n: number): string {
  const s = plainText(text || '')
  return s.length > n ? s.slice(0, n) + '…' : s
}
function stamp(ts?: number) {
  if (!ts) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(ts * 1000))
}
</script>
