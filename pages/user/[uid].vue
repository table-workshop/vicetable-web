<template>
  <main>
    <section class="page-head prof">
      <div class="container prof__inner">
        <div v-if="user?.avatar" class="prof__avatar">
          <img :src="user.avatar" :alt="user.screenName || user.name" width="88" height="88" />
        </div>
        <div class="prof__id">
          <p class="crumb"><a href="/">首页</a> / 用户</p>
          <h1>{{ user?.screenName || user?.name || '这位' }}</h1>
          <p class="page-head__meta">
            <span v-if="user?.name">@{{ user.name }}</span>
            <span v-if="user?.groupKey === 'administrator'">站长</span>
            <span v-else-if="user?.groupKey === 'editor'">编辑</span>
            <span v-if="user?.lvrzName">{{ user.lvrzName }}</span>
            <span v-if="user?.isvip">会员到 {{ vipUntil }}</span>
            <span v-if="user?.local">{{ user.local }}</span>
          </p>
        </div>
        <dl class="prof__stats">
          <div><dt>经验</dt><dd>{{ user?.experience ?? 0 }}</dd></div>
          <div><dt>金币</dt><dd>{{ user?.assets ?? 0 }}</dd></div>
          <div><dt>获赞</dt><dd>{{ user?.likeNum ?? 0 }}</dd></div>
          <div><dt>粉丝</dt><dd>{{ user?.fanNum ?? 0 }}</dd></div>
        </dl>
      </div>
    </section>

    <section class="section section--feed">
      <div class="container">
        <div class="section__head">
          <h2>他写的帖</h2>
          <span>{{ posts.length }} 条</span>
        </div>
        <div v-if="posts.length" class="pcs">
          <PostCard v-for="p in posts" :key="'p' + p.id" :post="p" />
        </div>
        <p v-else class="empty">还没发过帖。</p>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import type { StarList, StarPost } from '~/types/starpro'
import { plainText } from '~/composables/useContentBlocks'

interface StarProfile {
  uid: number
  name: string
  screenName: string
  avatar: string
  groupKey: string
  isvip: number
  vip: number
  experience: number
  assets: number
  likeNum: number
  fanNum: number
  followNum: number
  lvrzName: string
  local: string
}

const route = useRoute()
const api = useStarApi()
const uid = Number(route.params.uid)

const { data, error } = await useAsyncData('user-' + uid, async () => {
  const [user, posts] = await Promise.all([
    api.get<{ data: StarProfile }>('/SProUsers/userInfo', { key: uid }),
    api.get<StarList<StarPost>>('/SProForum/postList', {
      searchParams: JSON.stringify({ status: '1', authorId: uid }),
      limit: 20,
      page: 1,
      order: 'created'
    })
  ])
  return { user: user?.code === 1 ? user.data : null, posts: posts?.code === 1 ? posts.data : [] }
})

const user = computed(() => data.value?.user ?? null)
const posts = computed(() => data.value?.posts ?? [])

if (!user.value) {
  throw createError({ statusCode: error.value ? 502 : 404, statusMessage: '这个用户取不到' })
}

const vipUntil = computed(() => {
  const ts = user.value?.vip
  if (!ts) return ''
  return new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit' })
    .format(new Date(ts * 1000))
})

useHead(() => ({
  title: (user.value?.screenName || user.value?.name || '用户') + ' · ViceTable'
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
