<template>
  <Teleport to="body">
    <aside
      v-if="msg.open.value"
      id="msg-panel"
      class="msg"
      :class="{ 'msg--chat': Boolean(msg.active.value) }"
      role="complementary"
      :aria-label="msg.active.value ? '私信' : '消息'"
    >
      <div class="msg__glow" aria-hidden="true" />

      <header v-if="!msg.active.value" class="msg__head">
        <div class="msg__heading">
          <span class="msg__badge" aria-hidden="true">
            <AppIcon :name="msg.active.value ? 'message' : 'bell'" :size="18" />
          </span>
          <div class="msg__heading-copy">
            <h2 id="msg-title" class="msg__title">{{ msg.active.value ? '私信' : '消息' }}</h2>
            <p class="msg__sub" aria-live="polite">
              <template v-if="logged">
                <span
                  class="msg__pulse"
                  :class="{ 'is-syncing': msg.syncing.value }"
                  :title="msg.syncing.value ? '正在同步消息' : '消息实时同步'"
                  aria-hidden="true"
                />
                <span class="msg__live">{{ liveLabel }}</span>
                <span class="msg__sep" aria-hidden="true">·</span>
              </template>
              {{ headHint }}
            </p>
          </div>
        </div>
        <div class="msg__acts">
          <button
            v-if="!msg.active.value && logged"
            class="msg__read"
            type="button"
            :disabled="markDisabled"
            :aria-label="markLabel"
            :title="markTitle"
            @click="msg.markAllRead()"
          >
            <AppIcon name="check" :size="14" />
            <span class="msg__read-label">{{ markLabel }}</span>
            <span class="msg__read-short" aria-hidden="true">{{ markShort }}</span>
          </button>
          <button class="msg__x" type="button" aria-label="收起消息" @click="msg.close()">
            <AppIcon name="close" :size="18" />
          </button>
        </div>
      </header>

      <div v-if="msg.active.value && logged" class="msg__body msg__body--chat">
        <MessageChat :chat="msg.active.value" @back="msg.back()" />
      </div>

      <div v-else class="msg__body" :aria-busy="showSkeleton">
        <div v-if="!logged" class="msg__gate">
          <span class="msg__gate-icon" aria-hidden="true"><AppIcon name="lock" :size="22" /></span>
          <div class="msg__gate-copy">
            <h3>登录后查看消息</h3>
            <p>私信、评论提醒和系统通知都会集中在这里。</p>
          </div>
          <NuxtLink class="msg__gate-btn" to="/login?from=/">
            去登录
            <AppIcon name="chevron" :size="14" />
          </NuxtLink>
        </div>

        <div v-else-if="showSkeleton" class="msg__skeleton" aria-label="正在取消息">
          <div class="msg__skeleton-cards" aria-hidden="true">
            <span v-for="n in 3" :key="n" class="msg__sk msg__sk--card" />
          </div>
          <div class="msg__skeleton-rows" aria-hidden="true">
            <span v-for="n in 4" :key="n" class="msg__sk msg__sk--row" />
          </div>
        </div>

        <template v-else>
          <section class="msg__section" aria-labelledby="msg-overview">
            <header class="msg__section-head">
              <h3 id="msg-overview">消息概览</h3>
              <span>按类型查看</span>
            </header>
            <MessageDigest :items="msg.digest.value" />
          </section>

          <section class="msg__section" aria-labelledby="msg-notice">
            <header class="msg__section-head">
              <h3 id="msg-notice">通知</h3>
              <span>{{ noticeUnread > 0 ? `${noticeUnread} 条未读` : '系统与群聊' }}</span>
            </header>
            <ul class="msg__list">
              <MessageRow kind="system" :stamp="systemStamp" :preview="systemPreview" :unread="systemUnread" @open="openSystem" />
              <MessageRow
                v-if="msg.groupOn.value"
                kind="group"
                :stamp="msg.groupStamp.value"
                :preview="msg.groupPreview.value"
                :unread="msg.groupUnread.value"
                @open="openGroups"
              />
            </ul>
          </section>

          <section class="msg__section" aria-labelledby="msg-chats">
            <header class="msg__section-head">
              <h3 id="msg-chats">私信</h3>
              <span>{{ msg.chats.value.length ? `${msg.chats.value.length} 个会话` : '最近会话' }}</span>
            </header>

            <ul v-if="msg.chats.value.length" class="msg__list">
              <MessageRow
                v-for="chat in msg.chats.value"
                :key="chat.id"
                kind="chat"
                :chat="chat"
                :unread="msg.rowUnread(chat)"
                @open="msg.openChat(chat)"
              />
            </ul>

            <div v-else-if="msg.empty.value" class="msg__empty">
              <span class="msg__empty-icon" aria-hidden="true"><AppIcon name="message" :size="19" /></span>
              <strong>还没有私信</strong>
              <p>去圈子里认识新朋友，消息会出现在这里。</p>
              <NuxtLink to="/sections" @click="msg.close()">去逛逛</NuxtLink>
            </div>
          </section>

          <p v-if="msg.note.value" class="msg__note" role="status">
            <AppIcon name="check" :size="14" />
            <span>{{ msg.note.value }}</span>
          </p>
        </template>
      </div>
    </aside>
  </Teleport>
</template>

<script setup lang="ts">
/**
 * 右侧「消息」面板，对齐 App `pages/tabPage/msg.vue`：
 * 三个数字入口（新增关注 / 互动消息 / 资产消息）+ 系统消息 + 群聊助手 + 私信会话列表。
 * 取数在 `composables/useMessages.ts`，单行的三种形态在 `MessageRow.vue`；
 * 这里只管面板开合、滚动锁与 Esc。
 *
 * 形态：**不挡首页**。面板贴着右边固定，同时给整页让出等宽的位置（`.shell--msg`），
 * 所以首页照样能滚、能点、能跳；不是模态框，没有遮罩，也不锁 body 滚动。
 * 只有窄屏（≤64rem）没地方让位时才退化成整屏抽屉，那时才锁滚动。
 */
import { chatStamp } from '~/utils/chatMsg'

const auth = useAuth()
const msg = useMessages()

const logged = computed(() => auth.logged)
const unreadTotal = computed(() => msg.unreadTotal.value)
const activeName = computed(() => msg.active.value?.userJson?.name || '对方')
const systemPreview = computed(() => msg.systemPreview.value)
const systemUnread = computed(() => Number(msg.unread.value.system || 0))
const noticeUnread = computed(() => systemUnread.value + Number(msg.groupUnread.value || 0))
const systemStamp = computed(() => (msg.system.value?.created ? chatStamp(msg.system.value.created) : ''))

const headHint = computed(() => {
  if (msg.active.value) return `与 ${activeName.value} 的对话`
  if (!logged.value) return '登录后查看私信和通知'
  if (msg.loading.value && !msg.loaded.value) return '正在同步消息'
  if (msg.syncing.value && unreadTotal.value === 0) return '正在校准消息'
  return unreadTotal.value > 0 ? `还有 ${unreadTotal.value} 条未读` : '所有消息已读完'
})
const liveLabel = computed(() => (msg.syncing.value ? '同步中' : '实时'))

/** 当前抽屉状态属于哪个账号；换号时不能把上一个账号的 active/会话继续渲染出来 */
let ownerUid = 0

const markLabel = computed(() => (msg.marking.value ? '标记中…' : unreadTotal.value > 0 ? '全部已读' : '已读完'))
const markShort = computed(() => (unreadTotal.value > 0 ? '已读' : '读完'))
const markTitle = computed(() => (unreadTotal.value > 0 ? '把所有消息标记为已读' : '当前没有未读消息'))
const markDisabled = computed(() => !logged.value || msg.marking.value || unreadTotal.value === 0)
const showSkeleton = computed(() => logged.value && msg.loading.value && !msg.loaded.value)

/** 系统通知列表是独立页：先收抽屉，再跳过去 */
function openSystem() {
  msg.close()
  navigateTo('/messages/system')
}

/** 群聊助手同样是独立页（App `msg.vue` 的 groupList），点行不该没反应 */
function openGroups() {
  msg.close()
  navigateTo('/messages/groups')
}

/** 窄屏时面板占满一屏，这时才需要锁住后面的页面 */
const narrow = ref(false)
let mq: MediaQueryList | null = null

function syncNarrow(event?: MediaQueryListEvent) {
  narrow.value = event ? event.matches : Boolean(mq?.matches)
}

function syncScrollLock() {
  if (import.meta.server) return
  document.body.style.overflow = msg.open.value && narrow.value ? 'hidden' : ''
}

/** Esc：在会话里先退回列表，再按一次才收起面板 */
function onKey(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !msg.open.value) return
  if (msg.active.value) msg.back()
  else msg.close()
}

/** 收起面板时回到列表（下次打开还是从消息总览开始）；打开时取一次数 */
let openSyncTimer: ReturnType<typeof setInterval> | null = null
const OPEN_SYNC_MS = 8000

function stopOpenSync() {
  if (!openSyncTimer) return
  clearInterval(openSyncTimer)
  openSyncTimer = null
}

function startOpenSync() {
  stopOpenSync()
  openSyncTimer = setInterval(() => {
    if (msg.open.value && !document.hidden) void msg.syncLive()
  }, OPEN_SYNC_MS)
}

watch(() => msg.open.value, (on) => {
  syncScrollLock()
  if (!on) {
    stopOpenSync()
    msg.back()
    return
  }
  // 打开时先用完整快照铺骨架，再立即用收件箱列表校正一次；
  // 只等 15s 轮询会让用户刚打开就看到旧的 unreadNum 缓存。
  void msg.load().then(() => {
    if (msg.open.value) void msg.syncLive()
  })
  startOpenSync()
})

watch(narrow, syncScrollLock)

/**
 * 登录态是客户端才确定的（插件里 await 一次 /api/auth/session），
 * 而 layout 在登录跳转时不会重建 → `onMounted` 那次可能还看不到登录态，
 * 导航上的未读数字就会一直是空的。登录/换号只在这里补一次。
 */
watch(
  [() => auth.logged, () => auth.user?.uid],
  ([on, uid]) => {
    if (!on) {
      stopOpenSync()
      msg.stopRealtime()
      msg.reset()
      ownerUid = 0
      return
    }
    // uid 直接从 A 切到 B 时不会经过 !logged；此时必须清掉 A 的会话/active，
    // 否则 B 会在尚未加载完成前看到 A 的私信内容。
    if (ownerUid && Number(uid || 0) !== ownerUid) msg.reset(false)
    ownerUid = Number(uid || 0)
    msg.hydrateRead()
    void msg.load().then(() => {
      if (auth.logged) void msg.syncLive()
    })
    msg.startRealtime()
  }
)

onMounted(() => {
  msg.hydrateRead()
  ownerUid = Number(auth.user?.uid || 0)
  mq = window.matchMedia('(max-width: 64rem)')
  syncNarrow()
  mq.addEventListener('change', syncNarrow)
  window.addEventListener('keydown', onKey)
  if (auth.logged) {
    void msg.load().then(() => {
      if (auth.logged) void msg.syncLive()
    })
    msg.startRealtime()
  }
})

onBeforeUnmount(() => {
  stopOpenSync()
  msg.stopRealtime()
  mq?.removeEventListener('change', syncNarrow)
  window.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
})
</script>
