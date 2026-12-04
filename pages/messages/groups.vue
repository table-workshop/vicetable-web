<template>
  <main class="gchat">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '消息', to: '/messages/inbox' }, { label: '群聊助手' }]" />

    <section class="gchat__hero" aria-labelledby="gchat-title">
      <div class="gchat__intro">
        <p class="gchat__eyebrow"><span class="gchat__pulse" aria-hidden="true"></span>GROUP HUB · 群聊中枢</p>
        <h1 id="gchat-title" class="gchat__title">群聊助手</h1>
        <p class="gchat__lede">所有群聊都收在这里。先看最近聊了什么，再决定从哪一句接上。</p>

        <dl class="gchat__stats">
          <div class="gchat__stat">
            <dt>群聊</dt>
            <dd>{{ items.length }}</dd>
          </div>
          <div class="gchat__stat" :class="{ 'is-alert': unreadCount > 0 }">
            <dt>未读</dt>
            <dd>{{ unreadCount }}</dd>
          </div>
          <div class="gchat__stat">
            <dt>近 7 天活跃</dt>
            <dd>{{ activeCount }}</dd>
          </div>
        </dl>
      </div>

      <div class="gchat__signal" aria-hidden="true">
        <span class="gchat__signal-ring gchat__signal-ring--outer"></span>
        <span class="gchat__signal-ring gchat__signal-ring--inner"></span>
        <span class="gchat__signal-core"><AppIcon name="users" :size="30" /></span>
        <span class="gchat__signal-tag">ALWAYS ON</span>
      </div>
    </section>

    <div class="gchat__layout">
      <section class="gchat__panel" aria-labelledby="gchat-list-title">
        <header class="gchat__toolbar">
          <div class="gchat__search">
            <AppIcon class="gchat__search-icon" name="search" :size="16" />
            <input
              v-model="keyword"
              type="search"
              placeholder="搜索群聊名称"
              aria-label="搜索群聊名称"
            />
            <button
              v-if="keyword"
              class="gchat__search-clear"
              type="button"
              aria-label="清空搜索"
              @click="keyword = ''"
            >
              <AppIcon name="close" :size="13" />
            </button>
          </div>

          <div class="gchat__filters" role="group" aria-label="筛选群聊">
            <button
              class="gchat__filter"
              :class="{ 'is-active': filter === 'all' }"
              type="button"
              :aria-pressed="filter === 'all'"
              @click="filter = 'all'"
            >
              全部
            </button>
            <button
              class="gchat__filter"
              :class="{ 'is-active': filter === 'unread' }"
              type="button"
              :aria-pressed="filter === 'unread'"
              @click="filter = 'unread'"
            >
              有未读
              <span v-if="unreadCount" class="gchat__filter-count">{{ unreadCount }}</span>
            </button>
          </div>
        </header>

        <div class="gchat__list-head">
          <h2 id="gchat-list-title">最近会话</h2>
          <span>{{ shown.length }} 个群聊</span>
        </div>

        <div v-if="loading && !loaded" class="gchat__skeleton" aria-label="正在加载群聊">
          <div v-for="n in 3" :key="n" class="gchat__skeleton-row">
            <span class="gchat__skeleton-avatar"></span>
            <span class="gchat__skeleton-lines">
              <i></i>
              <i></i>
            </span>
          </div>
        </div>

        <div v-else-if="note && !loading" class="gchat__state gchat__state--error">
          <span class="gchat__state-icon"><AppIcon name="info" :size="22" /></span>
          <div>
            <h2>群聊没有取回来</h2>
            <p>{{ note }}</p>
          </div>
          <button class="gchat__retry" type="button" :disabled="loading" @click="retry">再试一次</button>
        </div>

        <div v-else-if="loaded && !shown.length" class="gchat__state gchat__state--empty">
          <span class="gchat__state-icon"><AppIcon name="message" :size="24" /></span>
          <div>
            <h2>{{ keyword || filter === 'unread' ? '没有匹配的群聊' : '还没有可加入的群聊' }}</h2>
            <p>
              {{ keyword || filter === 'unread'
                ? '换个关键词，或看看全部群聊。'
                : '等新的群聊出现后，会在这里收到。' }}
            </p>
          </div>
          <button
            v-if="keyword || filter === 'unread'"
            class="gchat__retry"
            type="button"
            @click="resetView"
          >
            清空筛选
          </button>
        </div>

        <ul v-else class="gchat__list">
          <li v-for="row in shown" :key="row.id" class="gchat__item">
            <NuxtLink
              class="gchat__row"
              :class="{ 'gchat__row--unread': badgeOf(row) > 0 }"
              :to="{ path: `/chat/${row.id}`, query: { name: row.name || '群聊' } }"
              :aria-label="rowLabel(row)"
            >
              <span class="gchat__avatar-wrap">
                <img
                  v-if="avatarOf(row)"
                  class="gchat__avatar"
                  :src="avatarOf(row)"
                  alt=""
                  loading="lazy"
                />
                <span v-else class="gchat__avatar gchat__avatar--text">{{ firstGlyph(row.name, '群') }}</span>
                <span class="gchat__avatar-mark"><AppIcon name="users" :size="11" /></span>
              </span>

              <span class="gchat__body">
                <span class="gchat__name-line">
                  <span class="gchat__name">{{ row.name || '未命名群聊' }}</span>
                  <span class="gchat__kind">群聊</span>
                </span>
                <span class="gchat__preview">{{ previewOf(row) }}</span>
              </span>

              <span class="gchat__meta">
                <time v-if="row.lastTime" class="gchat__time num" :datetime="stampOf(row)">
                  {{ msgStamp(row.lastTime) }}
                </time>
                <span v-if="badgeOf(row)" class="gchat__badge" :aria-label="`${badgeOf(row)} 条未读`">
                  {{ badgeOf(row) > 99 ? '99+' : badgeOf(row) }}
                </span>
                <AppIcon v-else class="gchat__arrow" name="chevron" :size="15" />
              </span>
            </NuxtLink>
          </li>
        </ul>

        <button
          v-if="shown.length && !done"
          class="gchat__more"
          type="button"
          :disabled="loading"
          @click="more"
        >
          {{ loading ? '正在加载…' : '加载更多群聊' }}
          <AppIcon v-if="!loading" name="down" :size="14" />
        </button>
      </section>

      <aside class="gchat__side">
        <section class="gchat__side-card gchat__side-card--accent">
          <span class="gchat__side-eyebrow">GROUP ETIQUETTE</span>
          <h2>先看气氛，<br />再开口。</h2>
          <p>群聊比私信更热闹。进群先读公告，接话前看一眼最近几条。</p>
          <ul class="gchat__rules">
            <li><span>01</span>不刷屏，不连续 @ 所有人</li>
            <li><span>02</span>交易与组队走站内约定</li>
            <li><span>03</span>剧透和资源先问一句</li>
          </ul>
          <NuxtLink class="gchat__side-link" to="/messages/inbox">
            回到消息中心
            <AppIcon name="chevron" :size="14" />
          </NuxtLink>
        </section>

        <section class="gchat__side-card">
          <span class="gchat__side-eyebrow">QUICK NOTE</span>
          <div class="gchat__side-note">
            <span class="gchat__side-note-icon"><AppIcon name="clock" :size="16" /></span>
            <p>会话按最近消息排序。未读数字来自服务端，打开群聊后会立刻同步。</p>
          </div>
        </section>
      </aside>
    </div>
  </main>
</template>

<script setup lang="ts">
import { useGroupChats, type GroupChat } from '~/composables/useGroupChats'
import { chatPreview, msgStamp } from '~/utils/chatMsg'
import { firstGlyph } from '~/utils/text'

definePageMeta({ middleware: 'auth' })

const auth = useAuth()
const { list } = useGroupChats()
const { items, loading, loaded, done, note, more, reload } = list
const myUid = computed(() => Number(auth.user?.uid || 0))

const keyword = ref('')
const filter = ref<'all' | 'unread'>('all')

/** 群聊角标优先读当前用户一侧；部分接口版本只回 unRead，保留回退。 */
function badgeOf(row: GroupChat): number {
  const n = Number(row.myUnRead ?? row.unRead ?? 0)
  if (n <= 0) return 0
  if (Number(row.lastMsg?.uid || 0) === myUid.value) return 0
  return n
}

const unreadCount = computed(() => items.value.reduce((sum, row) => sum + badgeOf(row), 0))
const activeCount = computed(() => {
  const since = Math.floor(Date.now() / 1000) - 7 * 24 * 60 * 60
  return items.value.filter((row) => Number(row.lastTime || 0) >= since).length
})

const shown = computed(() => {
  const q = keyword.value.trim()
  return items.value.filter((row) => {
    if (filter.value === 'unread' && badgeOf(row) <= 0) return false
    return !q || String(row.name || '').includes(q)
  })
})

function avatarOf(row: GroupChat): string {
  return Number(row.type) === 1 ? String(row.pic || '') : String(row.userJson?.avatar || row.pic || '')
}

/** 预览统一走 chatPreview；群聊多一个「发送者:」前缀。 */
function previewOf(row: GroupChat) {
  return chatPreview(row, {
    group: true,
    myUid: Number(auth.user?.uid || 0),
    senderName: String(row.lastMsg?.name || '群友')
  })
}

function rowLabel(row: GroupChat) {
  const n = badgeOf(row)
  return `${row.name || '群聊'}${n ? `，${n} 条未读` : ''}`
}

function stampOf(row: GroupChat) {
  return new Date(Number(row.lastTime || 0) * 1000).toISOString()
}

function resetView() {
  keyword.value = ''
  filter.value = 'all'
}

function retry() {
  void reload()
}

await reload()
useHead({ title: '群聊助手 · ViceTable' })
</script>
