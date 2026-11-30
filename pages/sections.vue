<template>
  <main class="hub">
    <section class="hub-hero">
      <div class="container hub-hero__inner">
        <p class="crumb"><NuxtLink to="/">首页</NuxtLink> / 圈子</p>
        <div class="hub-hero__title-row">
          <h1>罪恶城圈子</h1>
          <span class="hub-hero__stars" aria-label="五星社区">★★★★★</span>
        </div>
        <p class="hub-hero__lead">按兴趣分组。加入圈子，关注它的新主题；在圈子里发帖，让同好找到你。</p>
      </div>
      <div class="hub-hero__band">
        <dl class="container hub-hero__stats">
          <div class="hub-stat">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
              <path d="M4 7.5 12 3l8 4.5-8 4.5-8-4.5Z" />
              <path d="m4 12 8 4.5 8-4.5" />
              <path d="m4 16.5 8 4.5 8-4.5" />
            </svg>
            <div class="hub-stat__text">
              <dt>圈子</dt>
              <dd>{{ formatNumber(totalSections) }}</dd>
            </div>
          </div>
          <div class="hub-stat">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
              <path d="M4 5.5h16v10H9l-5 4v-14Z" />
              <path d="M8 9h8M8 12h5" />
            </svg>
            <div class="hub-stat__text">
              <dt>主题</dt>
              <dd>{{ formatNumber(totalPosts) }}</dd>
            </div>
          </div>
          <div class="hub-stat">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
              <circle cx="9" cy="8" r="3" />
              <path d="M3.5 19c.6-3 2.7-4.5 5.5-4.5s4.9 1.5 5.5 4.5" />
              <circle cx="17" cy="9" r="2.2" />
              <path d="M16 14.5c2.4.1 4 1.4 4.5 4" />
            </svg>
            <div class="hub-stat__text">
              <dt>用户</dt>
              <dd>{{ totalUsers === null ? '—' : formatNumber(totalUsers) }}</dd>
            </div>
          </div>
        </dl>
      </div>
    </section>

    <div class="container hub-shell" :class="{ 'hub-shell--single': !boardsMode }">
      <div class="hub-main">
        <div class="hub-bar">
          <div class="hub-tabs" role="tablist" aria-label="圈子筛选">
            <button
              v-for="item in MODES"
              :key="item.key"
              class="hub-tab nowrap"
              :class="{ 'is-on': mode === item.key }"
              type="button"
              role="tab"
              :aria-selected="mode === item.key"
              @click="mode = item.key"
            >
              {{ item.label }}
              <span v-if="item.key === 'all'">{{ allSections.length }}</span>
              <span v-else-if="item.key === 'joined'">{{ joinedCount }}</span>
            </button>
          </div>
          <label v-if="boardsMode" class="hub-search">
            <AppIcon class="hub-search__icon" name="search" :size="16" />
            <input v-model="q" type="search" placeholder="搜索圈子" aria-label="搜索圈子" />
            <button v-if="q" class="hub-search__clear" type="button" aria-label="清空搜索" @click="q = ''">
              <AppIcon name="close" :size="15" />
            </button>
          </label>
        </div>

        <p v-if="boardsMode && pending && !groups.length" class="hub__state">正在取圈子…</p>
        <p v-else-if="boardsMode && !visibleGroups.length" class="hub__state">
          {{ q ? '没有匹配的圈子，换个词试试。' : mode === 'joined' ? '你还没有加入任何圈子。' : '暂时没有圈子。' }}
        </p>

        <template v-if="boardsMode">
        <template v-for="group in visibleGroups" :key="group.parent.id">
          <section v-if="group.list.length" class="hub__group">
            <header v-if="!group.standalone" class="hub__grouphead">
              <div>
                <h2 class="hub__groupname">{{ group.parent.name }}</h2>
                <p class="hub__groupdesc">{{ cutText(group.parent.text, 120) || '这个分组下的圈子。' }}</p>
              </div>
              <span class="hub__groupnum">{{ group.list.length }} 个圈子</span>
            </header>
            <ul class="hub__rows">
              <li
                v-for="section in group.list"
                :key="section.id"
                class="board"
                :class="{ 'is-joined': Number(section.isFollow || 0) === 1 }"
              >
                <NuxtLink class="board__main" :to="`/section/${section.id}`">
                  <span
                    class="board__icon"
                    :class="{ 'board__icon--pic': section.pic }"
                    :style="section.pic ? { backgroundImage: `url(${section.pic})` } : {}"
                  >
                    <template v-if="!section.pic">{{ firstGlyph(section.name, '圈') }}</template>
                  </span>
                  <span class="board__copy">
                    <span class="board__title">{{ section.name }}</span>
                    <span class="board__desc">{{ cutText(section.text, 100) || '进入圈子看看大家在聊什么。' }}</span>
                    <span class="board__meta">
                      <span class="board__stat board__stat--post">{{ formatNumber(Number(section.postNum || 0)) }} 主题</span>
                      <span class="board__stat">{{ formatNumber(Number(section.followNum || 0)) }} 成员</span>
                    </span>
                  </span>
                </NuxtLink>
                <div class="board__side">
                  <NuxtLink
                    v-if="latestOf(section)"
                    class="board__latest"
                    :to="`/post/${latestOf(section)?.id}`"
                  >
                    <span class="board__latest-face">
                      <span class="board__latest-glyph">{{ firstGlyph(latestOf(section)?.userName || '匿', '匿') }}</span>
                      <img
                        v-if="latestOf(section)?.avatar"
                        :src="latestOf(section)?.avatar"
                        alt=""
                        loading="lazy"
                        @error="hideBrokenAvatar"
                      >
                    </span>
                    <span class="board__latest-copy">
                      <span class="board__latest-label">最新发布</span>
                      <span class="board__latest-title">{{ latestOf(section)?.title }}</span>
                      <span class="board__latest-meta">
                        {{ latestOf(section)?.userName || '匿名' }} ·
                        {{ relativeDate(Number(latestOf(section)?.created) || 0) }}
                      </span>
                    </span>
                  </NuxtLink>
                  <NuxtLink v-else class="board__latest board__latest--empty" :to="`/section/${section.id}`">
                    <span>暂无帖子</span>
                    <span>去发第一帖</span>
                  </NuxtLink>
                </div>
              </li>
            </ul>
          </section>
        </template>

        <p v-if="note" class="hub__note">{{ note }}</p>

        <section class="hub-faq">
          <div class="hub-faq__head">
            <h2>圈子常见问题</h2>
          </div>
          <div class="hub-faq__list">
            <details v-for="item in FAQ" :key="item.q" class="hub-faq__item">
              <summary><span>{{ item.q }}</span><AppIcon class="hub-faq__plus" name="plus" :size="17" /></summary>
              <p>{{ item.a }}</p>
            </details>
          </div>
        </section>
        </template>

        <section v-else-if="mode === 'replies'" class="feed">
          <header class="feed__head">
            <h2>近期回复</h2>
            <p>全站最新的回复，按时间倒序。</p>
          </header>
          <p v-if="repliesPending" class="hub__state">正在取回复…</p>
          <p v-else-if="!recentReplies?.length" class="hub__state">暂时没有回复。</p>
          <div v-else class="feed-list">
            <NuxtLink v-for="reply in recentReplies" :key="reply.id" class="reply-row" :to="`/post/${reply.topicId}`">
              <span class="feed__face">
                <span class="feed__glyph">{{ firstGlyph(reply.userName, '用') }}</span>
                <img v-if="reply.avatar" :src="reply.avatar" alt="" loading="lazy" @error="hideBrokenAvatar">
              </span>
              <span class="reply-row__body">
                <span class="reply-row__line">
                  <span class="reply-row__author">{{ reply.userName }}</span>
                  <span class="reply-row__in">在</span>
                  <span class="reply-row__topic">{{ reply.topicTitle }}</span>
                </span>
                <span class="reply-row__text">{{ reply.text }}</span>
                <span class="reply-row__meta feed-meta">
                  <span>{{ sectionForReply(reply) }}</span>
                  <span>{{ relativeDate(reply.created) }}</span>
                </span>
              </span>
            </NuxtLink>
          </div>
        </section>

        <section v-else class="feed">
          <header class="feed__head">
            <h2>最新帖子</h2>
            <p>所有圈子的最新发布，按时间倒序。</p>
          </header>
          <p v-if="!recentTopics.length" class="hub__state">暂时没有帖子。</p>
          <div v-else class="feed-list">
            <NuxtLink v-for="topic in recentTopics" :key="topic.id" class="topic-row" :to="`/post/${topic.id}`">
              <span class="feed__face">
                <span class="feed__glyph">{{ firstGlyph(topic.userName, '用') }}</span>
                <img v-if="topic.avatar" :src="topic.avatar" alt="" loading="lazy" @error="hideBrokenAvatar">
              </span>
              <span class="topic-row__body">
                <span class="topic-row__title">{{ topic.title }}</span>
                <span class="topic-row__meta feed-meta">
                  <span class="topic-row__section">{{ topic.sectionLabel || sectionName(topic.section) }}</span>
                  <span>{{ topic.userName }}</span>
                  <span>{{ relativeDate(topic.created) }}</span>
                </span>
              </span>
              <span class="topic-row__stats">
                <span><b>{{ formatNumber(topic.commentsNum) }}</b><small>回复</small></span>
                <span><b>{{ formatNumber(topic.views) }}</b><small>浏览</small></span>
              </span>
            </NuxtLink>
          </div>
        </section>
      </div>

      <aside v-if="boardsMode" class="hub-aside">
        <section class="side-card">
          <div class="side-card__head"><h3>热门话题</h3></div>
          <ol v-if="hotTopics.length" class="side-rank">
            <li v-for="(topic, i) in hotTopics" :key="topic.id">
              <span class="side-rank__no">{{ String(i + 1).padStart(2, '0') }}</span>
              <NuxtLink :to="`/post/${topic.id}`">
                <span class="side-rank__title">{{ topic.title }}</span>
                <span class="side-rank__meta feed-meta">
                  <span>{{ topic.sectionLabel || sectionName(topic.section) }}</span>
                  <span>{{ formatNumber(topic.views) }} 浏览</span>
                </span>
              </NuxtLink>
            </li>
          </ol>
          <p v-else class="side-card__empty">暂时没有话题。</p>
        </section>

        <section class="side-card">
          <div class="side-card__head"><h3>最新回复</h3></div>
          <ul v-if="recentReplies?.length" class="side-replies">
            <li v-for="reply in recentReplies.slice(0, 5)" :key="reply.id">
              <NuxtLink class="side-reply" :to="`/post/${reply.topicId}`">
                <span class="feed__face">
                  <span class="feed__glyph">{{ firstGlyph(reply.userName, '用') }}</span>
                  <img v-if="reply.avatar" :src="reply.avatar" alt="" loading="lazy" @error="hideBrokenAvatar">
                </span>
                <span class="side-reply__body">
                  <span class="side-reply__line"><b>{{ reply.userName }}</b> 在 {{ reply.topicTitle }}</span>
                  <span class="side-reply__text">{{ reply.text }}</span>
                  <span class="side-reply__meta feed-meta">
                    <span>{{ sectionForReply(reply) }}</span>
                    <span>{{ relativeDate(reply.created) }}</span>
                  </span>
                </span>
              </NuxtLink>
            </li>
          </ul>
          <p v-else class="side-card__empty">暂时没有回复。</p>
        </section>

        <section class="side-card">
          <div class="side-card__head"><h3>最新成员</h3><NuxtLink to="/rank/users">全部</NuxtLink></div>
          <ul v-if="newMembers.length" class="side-members">
            <li v-for="member in newMembers" :key="member.uid">
              <NuxtLink class="side-member" :to="`/user/${member.uid}`">
                <span class="feed__face">
                  <span class="feed__glyph">{{ firstGlyph(member.screenName || member.name, '用') }}</span>
                  <img v-if="member.avatar" :src="member.avatar" alt="" loading="lazy" @error="hideBrokenAvatar">
                </span>
                <span class="side-member__body">
                  <span class="side-member__name">{{ member.screenName || member.name }}</span>
                  <span class="side-member__meta">{{ relativeDate(member.created) || `UID ${member.uid}` }}</span>
                </span>
              </NuxtLink>
            </li>
          </ul>
          <p v-else class="side-card__empty">暂时没有成员。</p>
        </section>
      </aside>
    </div>

    <section v-if="boardsMode" class="hub-cta">
      <div class="container hub-cta__inner">
        <div>
          <h2>在罪恶城，找到同好</h2>
          <p>圈子是长期话题的落脚点。加入一个，或者先在帖子里认识几个人。</p>
        </div>
        <div class="hub-cta__acts">
          <NuxtLink class="btn btn--primary" to="/compose"><AppIcon name="plus" :size="16" />发第一帖</NuxtLink>
          <NuxtLink class="btn" to="/"><AppIcon name="home" :size="16" />回首页看看</NuxtLink>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
/**
 * 圈子总览。对齐 App `pages/forum/section.vue` 的分组模型，
 * 视觉参考 gta6cartel.com/forum：分组标题 + board 行 + 右栏社区信息。
 * 取数、加入/退出在 `useSectionList`，本文件只负责筛选与排版。
 */
import { cutText } from '~/utils/richText'
import { formatNumber } from '~/utils/formatApp'
import { firstGlyph } from '~/utils/text'
import { relativeDate } from '~/utils/formatApp'
import type { StarComment, StarList, StarPost, StarSection, StarUser } from '~/types/starpro'

const { groups, pending, note, load } = useSectionList()

await load()

const bff = useBff()
const { data: memberData } = await useAsyncData('sections-new-members', async () => {
  type UserPage = StarList<StarUser> & { code?: number }
  const fetchUsers = (order: string, limit: number) =>
    bff.get<UserPage>('/SProUsers/userList', { limit, page: 1, order })
  let res = await fetchUsers('created', 6)
  // `created` 需要登录态；匿名访客退回公开的活跃用户列表，再按注册时间本地倒序。
  if (res?.code !== 1) res = await fetchUsers('active', 100)
  return { total: Number(res?.total) || 0, users: Array.isArray(res?.data) ? res.data : [] }
})
const totalUsers = computed(() => Number(memberData.value?.total || 0))
const newMembers = computed(() => [...(memberData.value?.users || [])]
  .sort((a, b) => Number(b.created || 0) - Number(a.created || 0))
  .slice(0, 6))

/** 一次取全站最新主题，按 section 取每个圈子的第一条，避免每个 board 各发一次请求 */
interface LatestPostRow {
  id: number
  title: string
  section: number
  sectionLabel: string
  created: number
  commentsNum: number
  views: number
  userName: string
  avatar: string
}

const { data: latestPosts } = await useAsyncData('sections-latest-posts', async () => {
  const res = await bff.get<StarList<StarPost>>('/SProForum/postList', {
    searchParams: JSON.stringify({ status: '1' }),
    limit: 100,
    page: 1,
    order: 'created'
  })
  if (res?.code !== 1) return []
  // 只把 board 行需要的字段带进 SSR payload，避免把 100 篇正文/图片全序列化进 HTML
  return res.data.map((post): LatestPostRow => ({
    id: Number(post.id),
    title: post.title,
    section: Number(post.section),
    sectionLabel: post.sectionJson?.name || '',
    created: Number(post.created || 0),
    commentsNum: Number(post.commentsNum || 0),
    views: Number(post.views || 0),
    userName: post.userJson?.name || '匿名',
    avatar: post.userJson?.avatar || ''
  }))
})

const recentTopics = computed(() => (latestPosts.value || []).slice(0, 10))
const hotTopics = computed(() => [...(latestPosts.value || [])]
  .sort((a, b) => b.views - a.views)
  .slice(0, 5))

interface ReplyRow {
  id: number
  text: string
  created: number
  topicId: number
  topicTitle: string
  section: number
  sectionLabel: string
  userName: string
  avatar: string
}

const { data: recentReplies, pending: repliesPending } = await useAsyncData('sections-recent-replies', async () => {
  const res = await bff.get<StarList<StarComment>>('/SProForum/postCommentList', {
    searchParams: JSON.stringify({ status: '1' }),
    limit: 10,
    page: 1,
    order: 'created'
  })
  if (res?.code !== 1) return []
  return res.data
    .filter((row) => Number(row.postJson?.id || 0) > 0)
    .map((row): ReplyRow => ({
      id: Number(row.id),
      text: String(row.text || '').replace(/@\[\d+\]/g, '').replace(/\s+/g, ' ').trim() || '[图片]',
      created: Number(row.created || 0),
      topicId: Number(row.postJson?.id || 0),
      topicTitle: String(row.postJson?.title || '原帖'),
      section: Number(row.postJson?.section || row.forumid || 0),
      sectionLabel: row.postJson?.sectionJson?.name || '',
      userName: row.userJson?.name || '匿名',
      avatar: row.userJson?.avatar || ''
    }))
})

const latestById = computed(() => new Map((latestPosts.value || []).map(post => [post.id, post])))



function sectionForReply(reply: ReplyRow): string {
  return reply.sectionLabel || latestById.value.get(reply.topicId)?.sectionLabel || sectionName(reply.section)
}

const latestBySection = computed(() => {
  const map = new Map<number, LatestPostRow>()
  for (const post of latestPosts.value || []) {
    if (!map.has(post.section)) map.set(post.section, post)
  }
  return map
})

function latestOf(section: StarSection): LatestPostRow | undefined {
  return latestBySection.value.get(Number(section.id))
}

function hideBrokenAvatar(event: Event) {
  const img = event.target as HTMLImageElement
  img.style.display = 'none'
}

const MODES = [
  { key: 'all', label: '全部圈子' },
  { key: 'joined', label: '我加入的' },
  { key: 'replies', label: '近期回复' },
  { key: 'topics', label: '最新帖子' }
] as const

const FAQ = [
  { q: '怎么加入一个圈子？', a: '进入圈子后点「加入」。加入后，这个圈子的新主题会出现在你的关注动态里。' },
  { q: '加入圈子要审核吗？', a: '公开圈子直接加入；如果圈子有特殊限制，会在加入时给出提示。' },
  { q: '怎么在圈子里发帖？', a: '进入圈子后点「发主题」，或者在发帖页选择对应圈子。帖子的标题和正文会同时出现在圈子与全站。' },
  { q: '圈子由谁管理？', a: '每个圈子有圈主。圈主可以置顶主题、维护秩序；遇到问题可以在圈子详情页查看圈主并联系。' }
]

const mode = ref<(typeof MODES)[number]['key']>('all')
const q = ref('')

/** 没有子圈子的父圈子也是一个独立圈子，不能因为 subList 为空就消失 */
function boardsOf(group: (typeof groups.value)[number]): StarSection[] {
  return group.subList.length ? group.subList : [group.parent]
}

const allSections = computed(() => groups.value.flatMap(boardsOf))
const joinedCount = computed(() => allSections.value.filter(s => Number(s.isFollow || 0) === 1).length)
const totalSections = computed(() => allSections.value.length)
const totalPosts = computed(() => allSections.value.reduce((n, s) => n + Number(s.postNum || 0), 0))
const boardsMode = computed(() => mode.value === 'all' || mode.value === 'joined')
const sectionNames = computed(() => {
  const map = new Map<number, string>()
  for (const group of groups.value) {
    map.set(Number(group.parent.id), group.parent.name)
    for (const sub of group.subList) map.set(Number(sub.id), sub.name)
  }
  return map
})

function sectionName(id: number): string {
  return sectionNames.value.get(Number(id)) || '圈子'
}

function matches(section: StarSection) {
  const needle = q.value.trim().toLowerCase()
  if (!needle) return true
  return `${section.name} ${section.text}`.toLowerCase().includes(needle)
}

function filtered(group: (typeof groups.value)[number]): StarSection[] {
  const needle = q.value.trim()
  // 命中父分组时保留整组；否则只留下命中的圈子
  let list = boardsOf(group)
  if (needle && !matches(group.parent)) list = list.filter(matches)
  if (mode.value === 'joined') list = list.filter(s => Number(s.isFollow || 0) === 1)
  return list
}

const visibleGroups = computed(() => {
  const rows = groups.value.map(group => ({
    parent: group.parent,
    list: filtered(group),
    standalone: group.subList.length === 0
  })).filter(group => group.list.length)
  return rows
})

useHead({ title: '圈子 · ViceTable' })
</script>
