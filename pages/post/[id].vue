<template>
  <main v-if="post">
    <article class="post">
      <div class="container post__inner">
        <h1 class="post__title">{{ post.title || '无标题' }}</h1>
        <p class="post__byline">
          <img v-if="post.userJson?.avatar" class="post__avatar" :src="post.userJson.avatar" alt="" />
          <a class="post__author" :href="'/user/' + post.userJson?.uid">{{ post.userJson?.name || '匿名' }}</a>
          <a v-if="post.sectionJson?.name" class="chip" :href="'/section/' + post.section">
            {{ post.sectionJson.name }}
          </a>
          <span class="post__date">{{ stamp(post.modified) }}</span>
          <a v-if="token" class="pill post__reply" href="#reply">回一句</a>
          <a v-else class="pill post__reply" href="/login">登录后回复</a>
        </p>

        <div class="post__body">
          <template v-for="(b, i) in blocks" :key="i">
            <p v-if="b.type === 'text'">{{ b.text }}</p>
            <figure v-else class="post__figure">
              <img :src="b.src" alt="" loading="lazy" />
            </figure>
          </template>
        </div>

        <section class="post__comments">
          <div class="post__comments-head">
            <h2>{{ total }} 条回复</h2>
            <a class="post__back" href="/">回到首页</a>
          </div>

          <ul v-if="list.length" class="crows">
            <li v-for="c in list" :key="c.id" class="crow">
              <img v-if="c.userJson?.avatar" class="crow__avatar" :src="c.userJson.avatar" alt="" loading="lazy" />
              <div class="crow__main">
                <p class="crow__head">
                  <a class="crow__who" :href="'/user/' + c.userJson?.uid"><b>{{ c.userJson?.name || '匿名' }}</b></a>
                  <span>{{ stamp(c.created) }}</span>
                </p>
                <p class="crow__text">{{ cut(c.text, 400) }}</p>
              </div>
            </li>
          </ul>
          <p v-else class="empty">还没有人回。第一句你来。</p>

          <form v-if="token" id="reply" class="reply" @submit.prevent="submit">
            <label class="visually-hidden" for="reply-text">写一句</label>
            <textarea
              id="reply-text"
              v-model="draft"
              rows="3"
              maxlength="600"
              placeholder="说点具体的：谁的服、哪个插件、卡在哪一步。"
            ></textarea>
            <div class="reply__foot">
              <span v-if="notice" class="reply__note">{{ notice }}</span>
              <button class="pill pill--fill" type="submit" :disabled="busy || !draft.trim()">
                {{ busy ? '发' : '发出去' }}
              </button>
            </div>
          </form>
          <p v-else class="reply__gate">想回帖得先<a href="/login">登录</a>。账号还是 App 那个。</p>
        </section>
      </div>
    </article>
  </main>
</template>

<script setup lang="ts">
import type { StarPost, StarList, StarComment } from '~/types/starpro'
import { htmlToBlocks, plainText } from '~/composables/useContentBlocks'

const route = useRoute()
const api = useStarApi()
const id = Number(route.params.id)
const token = useCookie<string | null>('vt_token')

const { data, error, refresh } = await useAsyncData('post-' + id, async () => {
  const [post, comments] = await Promise.all([
    api.get<{ data: StarPost }>('/SProForum/postInfo', { id }),
    // 与 App pages/forum/info.vue:1736-1760 getCommentsList 同款：searchParams = { forumid }。
    // App 只在「只看楼主」时才加 uid；后端把 uid 当作者条件用（uid=0 → total 变 0），
    // 属 API 侧语义问题，不在前端替它绕。status 后端写死 1，传了也是空动作，故不传。
    api.get<StarList<StarComment>>('/SProForum/postCommentList', {
      searchParams: JSON.stringify({ forumid: id }),
      limit: 20,
      page: 1
    })
  ])
  return {
    post: post?.data ?? null,
    list: comments?.data ?? [],
    total: comments?.total ?? 0
  }
})

const post = computed(() => data.value?.post ?? null)
const list = computed(() => data.value?.list ?? [])
const total = computed(() => data.value?.total ?? 0)
const blocks = computed(() => (post.value ? htmlToBlocks(post.value.text || '') : []))

if (!post.value) {
  throw createError({ statusCode: error.value ? 502 : 404, statusMessage: '帖子不存在或取不到' })
}

const draft = ref('')
const busy = ref(false)
const notice = ref('')

async function submit() {
  const text = draft.value.trim()
  if (!text || busy.value) return
  busy.value = true
  notice.value = ''
  try {
    // 与 App pages/forum/info.vue:1089-1101 同款：GET，参数 postid / text / parent
    const raw = await $fetch<string>('/api/SProForum/postComments', {
      query: { postid: id, text, parent: 0 },
      responseType: 'text'
    })
    const res = JSON.parse(raw) as { code: number; msg?: string; data?: { visible?: boolean } }
    if (res.code === 1) {
      draft.value = ''
      notice.value = res.data?.visible === false ? '发出去了，等审核。' : ''
      await refresh()
    } else {
      notice.value = res.msg || '没发出去'
    }
  } catch {
    notice.value = '网络没通，再试一次'
  } finally {
    busy.value = false
  }
}

useHead(() => ({
  title: post.value?.title ? post.value.title + ' · ViceTable' : 'ViceTable',
  meta: [
    {
      name: 'description',
      content: plainText(post.value?.text || '').slice(0, 120)
    }
  ]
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