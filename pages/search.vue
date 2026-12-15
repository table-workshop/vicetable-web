<template>
  <main>
    <section class="page-head">
      <div class="container">
        <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '搜索' }]" />
        <h1>{{ q ? '搜「' + q + '」' : '搜索' }}</h1>
        <form class="searchbox searchbox--page" role="search" @submit.prevent="go">
          <label class="visually-hidden" for="q">关键词</label>
          <AppIcon class="searchbox__icon" name="search" :size="18" />
          <input id="q" v-model="keyword" name="q" type="search" placeholder="搜索主题、圈子或用户" />
          <button v-if="keyword" class="searchbox__clear" type="button" aria-label="清空搜索" @click="keyword = ''">
            <AppIcon name="close" :size="14" />
          </button>
          <button class="searchbox__submit" type="submit">搜索</button>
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
            <PostCard v-for="p in posts.items.value" :key="'p' + p.id" :post="p" :names="postNames" origin="search" />
          </div>
          <p v-else class="empty">暂时没有数据</p>
        </template>

        <template v-else-if="tab === 'space'">
          <div v-if="spaces.items.value.length" class="us-list">
            <SpaceItem v-for="s in spaces.items.value" :key="'s' + s.id" :item="s" :names="spaceNames" origin="search" />
          </div>
          <p v-else class="empty">暂时没有动态</p>
        </template>

        <template v-else>
          <div v-if="users.items.value.length" class="us-list">
            <UserRow v-for="u in users.items.value" :key="'u' + u.uid" :user="u" origin="search" />
          </div>
          <p v-else class="empty">暂时没有数据</p>
        </template>

        <div v-if="cur.items.value.length && !cur.done.value" class="more-row">
          <button class="pill nowrap" type="button" :disabled="cur.loading.value" @click="cur.more()">
            {{ cur.loading.value ? '正在加载中...' : '加载更多' }}
          </button>
        </div>
      </div>
    </section>

    <section v-else class="section section--feed search-empty">
      <div class="container">
        <section v-if="history.items.value.length" class="sh" aria-labelledby="sh-title">
          <header class="sh__head">
            <h2 id="sh-title" class="sh__title">历史记录</h2>
            <button v-if="!history.editing.value" class="sh__manage" type="button" @click="history.startEdit()">管理</button>
            <div v-else class="sh__edit">
              <button class="sh__editbtn" type="button" @click="history.clearAll()">全部删除</button>
              <span class="sh__sep" aria-hidden="true">|</span>
              <button class="sh__editbtn" type="button" @click="history.endEdit()">完成</button>
            </div>
          </header>
          <div class="sh__list">
            <div v-for="(item, index) in history.visible.value" :key="item" class="sh__item">
              <button class="sh__textbtn" type="button" @click="pickHistory(item)">{{ historyText(item) }}</button>
              <button v-if="history.editing.value" class="sh__del" type="button" aria-label="删除这条记录" @click="history.remove(index)">×</button>
            </div>
            <button v-if="history.hasMore.value" class="sh__item sh__item--more" type="button" @click="history.expand()">展开</button>
          </div>
        </section>
        <div v-else class="empty empty--panel search-suggest">
          <p class="search-suggest__title">输入关键词开始搜索</p>
          <p class="search-suggest__lead">试试社区里正在讨论的话题</p>
          <div class="search-suggest__chips">
            <button
              v-for="word in SEARCH_SUGGESTIONS"
              :key="word"
              class="search-suggest__chip"
              type="button"
              @click="pickSuggestion(word)"
            >
              {{ word }}
            </button>
          </div>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
const router = useRouter()

const { q, tab, posts, spaces, users } = useSearch()
const { names: spaceNames, hydrate: hydrateSpaceNames } = useSpaceMentionNames(() => spaces.items.value)
const { names: postNames, hydrate: hydratePostNames } = usePostMentionNames(() => posts.items.value)
await Promise.all([hydrateSpaceNames(), hydratePostNames()])
const history = useSearchHistory()
const keyword = ref(q.value)
const SEARCH_SUGGESTIONS = ['GTA6PC移植', '启动器', 'FiveM', '插件', '官方公告']

onMounted(() => history.load())

watch(q, (next) => {
  keyword.value = next
})

/** App `formatHistoryText`：超过 10 个字截断加省略号 */
function historyText(text: string) {
  return text.length > 10 ? text.slice(0, 10) + '...' : text
}

function search(text: string) {
  const next = text.trim()
  if (next) history.add(next)
  if (next === q.value) return
  void router.push({ path: '/search', query: next ? { q: next } : {} })
}

/** 站内跳转走客户端路由：整页刷新会把消息面板和页面状态清空 */
function go() {
  search(keyword.value)
}

function pickHistory(text: string) {
  if (history.editing.value) return
  keyword.value = text
  search(text)
}

function pickSuggestion(text: string) {
  keyword.value = text
  search(text)
}

const cur = computed(() => (tab.value === 'space' ? spaces : tab.value === 'user' ? users : posts))

if (q.value) await posts.reload()

useHead(() => ({
  title: q.value ? '搜「' + q.value + '」· ViceTable' : '搜索 · ViceTable',
  meta: [{ name: 'robots', content: q.value ? 'noindex' : 'index' }]
}))
</script>
