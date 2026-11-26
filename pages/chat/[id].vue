<script setup lang="ts">
/**
 * 会话详情（私聊收发）。对齐 App `pages/chat/chat.vue` 的语义：
 * 分页取最新一页、往上翻更早、3 秒轮询、进页与离开各调一次 `msgSetRead`。
 * 不做（都属「需要新增页面/协议」）：群聊、@ 提及选人、语音录制、转账发起、聊天记录页、
 * 拉黑/举报/删除聊天室（App 在 `pages/chat/info.vue`，网页端顶栏只保留「对方主页」）。
 */
import { MSG_POLL_MS, dayKey, dayLabel } from '~/utils/chatMsg'

const route = useRoute()
const auth = useAuth()

const chatid = Number(route.params.id || 0)
const peerUid = Number(route.query.uid || 0)

if (!chatid) throw createError({ statusCode: 404, statusMessage: '会话不存在' })
if (!auth.logged) await navigateTo('/login?from=' + encodeURIComponent(route.fullPath))

const chat = await useChatThread(chatid, peerUid)
const { peer, messages, hasMore, loadingOlder, sending, uploading, notFollowed, empty, note } = chat

const fallbackName = String(route.query.name || '')
const name = computed(() => String(peer.value?.screenName || peer.value?.name || fallbackName || '对方'))
const avatar = computed(() => String(peer.value?.avatar || ''))
const initial = computed(() => (name.value[0] || '·').toUpperCase())
const banned = computed(() => Number(peer.value?.bantime || 0) > 0)
const myUid = computed(() => Number(auth.user?.uid || 0))

/** 每天第一条前面插日期分隔 */
const rows = computed(() => {
  let lastDay = ''
  return messages.value.map((msg, i) => {
    const day = dayKey(Number(msg.created || 0))
    const showDay = day !== lastDay
    lastDay = day
    return { key: String(msg.id ?? msg.created + '-' + i), msg, day, showDay }
  })
})

const olderLabel = computed(() => (loadingOlder.value ? '正在翻' : '看更早的'))

const listEl = ref<HTMLElement | null>(null)

function toBottom() {
  const el = listEl.value
  if (!el) return
  el.scrollTop = el.scrollHeight
}

/** 是否贴在底部：只有贴底时来新消息才自动滚，翻旧消息时不许被拽回去 */
const stick = ref(true)

function onScroll() {
  const el = listEl.value
  if (!el) return
  stick.value = el.scrollHeight - el.scrollTop - el.clientHeight < 120
  if (el.scrollTop < 48 && hasMore.value && !loadingOlder.value) void chat.loadOlder(el)
}

/** 进会话即标记已读，并把导航上的未读数同步刷新（服务端 setRead 后 unreadNum 归零） */
const messagesBox = useMessages()

/** 面板里正在看同一个会话时由面板轮询，这里就不再重复请求 */
function panelOwnsThisChat(): boolean {
  const on = messagesBox.active.value
  return messagesBox.open.value && !!on && Number(on.id) === chatid
}

let timer: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  toBottom()
  messagesBox.markChatRead(chatid)
  void chat.setRead().then(() => messagesBox.load())
  timer = setInterval(() => {
    if (document.visibilityState === 'visible' && !panelOwnsThisChat()) void chat.load(false)
  }, MSG_POLL_MS)
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
  void chat.setRead()
})

watch(
  () => messages.value.length,
  () => {
    if (stick.value) nextTick(toBottom)
  }
)

async function onSend(text: string) {
  const ok = await chat.sendText(text)
  if (ok) nextTick(toBottom)
}

async function onImage(file: File) {
  const ok = await chat.sendImage(file)
  if (ok) nextTick(toBottom)
}

useHead({ title: () => name.value + ' · 私信 | ViceTable' })
</script>

<template>
  <main class="ct">
    <ChatHeader
      :peer-uid="peerUid"
      :name="name"
      :avatar="avatar"
      :initial="initial"
      :online="Number(peer?.isOnline || 0) === 1"
      :banned="banned"
    />

    <section class="ct-thread">
      <p v-if="notFollowed" class="ct-hint">
        你还不是 Ta 的粉丝，关注后能看到更多动态。
        <button type="button" class="pill pill--quiet nowrap" @click="chat.toggleFollow()">关注 Ta</button>
      </p>
      <button
        v-if="hasMore"
        type="button"
        class="pill pill--quiet ct-older nowrap"
        :disabled="loadingOlder"
        @click="chat.loadOlder(listEl)"
      >
        {{ olderLabel }}
      </button>

      <ol v-if="!empty" ref="listEl" class="ct-list" @scroll.passive="onScroll">
        <template v-for="row in rows" :key="row.key">
          <li v-if="row.showDay" class="ct-day">
            <span>{{ dayLabel(row.day) }}</span>
          </li>
          <ChatBubble
            :msg="row.msg"
            :mine="Number(row.msg.uid) === myUid"
            :peer-uid="peerUid"
            :peer-avatar="avatar"
            :peer-initial="initial"
          />
        </template>
      </ol>
      <p v-else class="ct-empty">还没有消息，先打个招呼吧。</p>

      <p class="ct-note">
        <span v-if="note">{{ note }}</span>
        <span class="ct-note__soon">聊天记录、拉黑、举报要先做对应页面，这里先不铺。</span>
      </p>
    </section>

    <ChatComposer
      :disabled="!auth.logged"
      :sending="sending"
      :uploading="uploading"
      @send="onSend"
      @image="onImage"
    />
  </main>
</template>

