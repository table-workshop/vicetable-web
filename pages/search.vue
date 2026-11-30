<template>
  <main>
    <section class="page-head">
      <div class="container">
        <p class="crumb"><NuxtLink to="/">首页</NuxtLink> / 搜索</p>
        <h1>{{ q ? '搜「' + q + '」' : '搜索' }}</h1>
        <form class="search" @submit.prevent="go">
          <label class="visually-hidden" for="q">关键词</label>
          <input id="q" v-model="keyword" name="q" type="search" placeholder="搜索主题、圈子或用户" />
          <button class="pill pill--fill" type="submit"><AppIcon name="search" :size="16" />搜索</button>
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
            <PostCard v-for="p in posts.items.value" :key="'p' + p.id" :post="p" :names="postNames" />
          </div>
          <p v-else class="empty">暂时没有数据</p>
        </template>

        <template v-else-if="tab === 'space'">
          <div v-if="spaces.items.value.length" class="us-list">
            <SpaceItem v-for="s in spaces.items.value" :key="'s' + s.id" :item="s" :names="spaceNames" />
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
          <button class="pill nowrap" type="button" :disabled="cur.loading.value" @click="cur.more()">
            {{ cur.loading.value ? '正在加载中...' : '加载更多' }}
          </button>
        </div>
      </div>
    </section>

    <section v-else class="section section--feed">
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
        <p v-else class="empty empty--panel">输入关键词开始搜索</p>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import { collectMentionUids } from '~/utils/mention'

const router = useRouter()

const { q, tab, posts, spaces, users } = useSearch()
const badges = useUserBadges()
const spaceNames = ref<Record<string, string>>({})
const postNames = ref<Record<string, string>>({})

async function hydrateSpaceNames() {
  const uids = collectMentionUids(
    spaces.items.value.flatMap((item) => [item.text, item.forwardJson?.text])
  )
  if (!uids.length) {
    spaceNames.value = {}
    return
  }
  await badges.ensure(uids)
  spaceNames.value = Object.fromEntries(uids.map((id) => [String(id), badges.displayName(id)]))
}
watch(
  () => spaces.items.value.map((item) => `${item.text || ''}|${item.forwardJson?.text || ''}`).join('||'),
  () => void hydrateSpaceNames(),
  { immediate: true }
)

async function hydratePostNames() {
  const uids = collectMentionUids(posts.items.value.map((item) => item.text))
  if (!uids.length) {
    postNames.value = {}
    return
  }
  await badges.ensure(uids)
  postNames.value = Object.fromEntries(uids.map((id) => [String(id), badges.displayName(id)]))
}
watch(() => posts.items.value.map((item) => item.text).join('|'), () => void hydratePostNames(), { immediate: true })
const history = useSearchHistory()
const keyword = ref(q.value)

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

const cur = computed(() => (tab.value === 'space' ? spaces : tab.value === 'user' ? users : posts))

if (q.value) await posts.reload()

useHead(() => ({
  title: q.value ? '搜「' + q.value + '」· ViceTable' : '搜索 · ViceTable',
  meta: [{ name: 'robots', content: q.value ? 'noindex' : 'index' }]
}))
</script>