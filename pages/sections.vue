<template>
  <main class="hub">
    <section class="hub-hero">
      <div class="container hub-hero__inner">
        <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '圈子' }]" />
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
          <div v-if="boardsMode" class="searchbox searchbox--hub" role="search">
            <AppIcon class="searchbox__icon" name="search" :size="17" />
            <input v-model="q" type="search" placeholder="搜索圈子" aria-label="搜索圈子" />
            <button v-if="q" class="searchbox__clear" type="button" aria-label="清空搜索" @click="q = ''">
              <AppIcon name="close" :size="14" />
            </button>
          </div>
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
                      <UserVerifyBadge
                        v-if="Number(latestOf(section)?.lvrz || 0) > 0"
                        :verified-name="latestOf(section)?.lvrzName"
                      />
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

        <section v-if="recentTopics.length" class="feed hub-recent">
          <header class="feed__head">
            <h2>最近主题</h2>
            <p>圈子里刚刚发出来的讨论，按时间倒序。</p>
          </header>
          <div class="feed-list">
            <NuxtLink v-for="topic in recentTopics.slice(0, 5)" :key="topic.id" class="topic-row" :to="`/post/${topic.id}`">
              <span class="feed__face">
                <span class="feed__glyph">{{ firstGlyph(topic.userName, '用') }}</span>
                <img v-if="topic.avatar" :src="topic.avatar" alt="" loading="lazy" @error="hideBrokenAvatar">
                <UserVerifyBadge
                  v-if="Number(topic.lvrz || 0) > 0"
                  :verified-name="topic.lvrzName"
                />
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
                <UserVerifyBadge
                  v-if="Number(reply.lvrz || 0) > 0"
                  :verified-name="reply.lvrzName"
                />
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
                <UserVerifyBadge
                  v-if="Number(topic.lvrz || 0) > 0"
                  :verified-name="topic.lvrzName"
                />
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
          <div class="side-card__head"><h3>热议主题</h3></div>
          <ol v-if="hotTopics.length" class="side-rank">
            <li v-for="(topic, i) in hotTopics.slice(0, 4)" :key="topic.id">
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
            <li v-for="reply in recentReplies.slice(0, 3)" :key="reply.id">
              <NuxtLink class="side-reply" :to="`/post/${reply.topicId}`">
                <span class="feed__face">
                  <span class="feed__glyph">{{ firstGlyph(reply.userName, '用') }}</span>
                  <img v-if="reply.avatar" :src="reply.avatar" alt="" loading="lazy" @error="hideBrokenAvatar">
                  <UserVerifyBadge
                    v-if="Number(reply.lvrz || 0) > 0"
                    :verified-name="reply.lvrzName"
                  />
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
              <NuxtLink class="side-member" :to="`/user/${member.uid}?from=sections`">
                <span class="feed__face">
                  <span class="feed__glyph">{{ firstGlyph(member.screenName || member.name, '用') }}</span>
                  <img v-if="member.avatar" :src="member.avatar" alt="" loading="lazy" @error="hideBrokenAvatar">
                  <UserVerifyBadge
                    v-if="Number(member.lvrz || 0) > 0"
                    :verified-name="member.lvrzName"
                  />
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
import { cutText } from '~/utils/richText'
import { formatNumber, relativeDate } from '~/utils/formatApp'
import { firstGlyph } from '~/utils/text'
import type { StarSection } from '~/types/starpro'
import { useSectionHub } from '~/composables/useSectionHub'

const {
  ready,
  groups,
  pending,
  note,
  totalUsers,
  newMembers,
  recentTopics,
  hotTopics,
  recentReplies,
  repliesPending,
  latestOf,
  boardsOf,
  allSections,
  joinedCount,
  totalSections,
  totalPosts,
  sectionName,
  sectionForReply
} = useSectionHub()
await ready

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

const boardsMode = computed(() => mode.value === 'all' || mode.value === 'joined')

function hideBrokenAvatar(event: Event) {
  const img = event.target as HTMLImageElement
  img.style.display = 'none'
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
  if (mode.value === 'joined') list = list.filter((section) => Number(section.isFollow || 0) === 1)
  return list
}

const visibleGroups = computed(() =>
  groups.value
    .map((group) => ({
      parent: group.parent,
      list: filtered(group),
      standalone: group.subList.length === 0
    }))
    .filter((group) => group.list.length)
)

useHead({ title: '圈子 · ViceTable' })
</script>