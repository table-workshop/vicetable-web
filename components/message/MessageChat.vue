<script setup lang="ts">
/**
 * 消息面板里的内嵌会话：列表点某一行就地打开，不用跳页。
 * 「全屏」才去 `/chat/{id}`（那边有图片、表情、翻旧消息、关注提示）。
 */
import type { StarChat, StarChatMsg } from '~/types/starpro'
import { MSG_MAX_LENGTH, MSG_POLL_MS, dayKey, dayLabel, msgStamp, transferOf } from '~/utils/chatMsg'

const props = defineProps<{ chat: StarChat }>()
const emit = defineEmits<{ (e: 'back'): void }>()

const inbox = useMessages()
const auth = useAuth()

const chatid = computed(() => Number(props.chat.id || 0))
const peerUid = computed(() => Number(props.chat.toid || props.chat.userJson?.uid || 0))
const thread = useChatThreadCore(chatid.value, peerUid.value)
const { messages, empty, sending, hasMore, loadingOlder } = thread

const peerName = computed(() => thread.peer.value?.name || props.chat.userJson?.name || '对方')
const fullLink = computed(
  () => '/chat/' + chatid.value + '?uid=' + peerUid.value + '&name=' + encodeURIComponent(peerName.value)
)
const draft = ref('')
const listEl = ref<HTMLElement | null>(null)
const sendLabel = computed(() => (sending.value ? '发送中' : '发送'))

/** 消息 + 日期分隔混排（日期分隔只在跨天处出现一行） */
const rows = computed(() => {
  const out: Array<
    { kind: 'day'; key: string; text: string } | { kind: 'msg'; key: string; msg: StarChatMsg }
  > = []
  let last = ''
  for (const m of messages.value) {
    const day = dayKey(Number(m.created || 0))
    if (day !== last) {
      last = day
      out.push({ kind: 'day', key: 'd' + day, text: dayLabel(day) })
    }
    out.push({ kind: 'msg', key: 'm' + (m.id ?? m.created), msg: m })
  }
  return out
})

const isMine = (uid: number) => Number(uid) === Number(auth.user?.uid || 0)
const shot = (msg: StarChatMsg) => String(msg.url || '')

const transfer = (msg: StarChatMsg) => transferOf(msg.text)

function toBottom() {
  nextTick(() => {
    const el = listEl.value
    if (el) el.scrollTop = el.scrollHeight
  })
}

/** 贴底才跟着新消息走；往上翻旧消息时不许被拽回底部 */
const stick = ref(true)

function onScroll() {
  const el = listEl.value
  if (!el) return
  stick.value = el.scrollHeight - el.scrollTop - el.clientHeight < 120
  if (el.scrollTop < 48 && hasMore.value && !loadingOlder.value) void thread.loadOlder(el)
}

const olderLabel = computed(() => (loadingOlder.value ? '正在翻' : '看更早的'))

async function submit() {
  const text = draft.value
  if (!text.trim() || sending.value) return
  const ok = await thread.sendText(text)
  if (ok) draft.value = ''
  toBottom()
}

function leave() {
  emit('back')
  void thread.setRead()
}

/** 和专属页一样每 3 秒看一眼新消息，页面不在前台就不轮询 */
let timer: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  toBottom()
  inbox.markChatRead(chatid.value)
  void thread.setRead().then(() => inbox.load())
  timer = setInterval(() => {
    if (document.visibilityState === 'visible') void thread.load(false)
  }, MSG_POLL_MS)
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

watch(
  () => messages.value.length,
  () => {
    if (stick.value) toBottom()
  }
)
</script>

<template>
  <div class="msgchat">
    <div class="msgchat__bar">
      <button class="msgchat__back nowrap" type="button" @click="leave">← 返回</button>
      <span class="msgchat__who">{{ peerName }}</span>
      <NuxtLink class="msgchat__full nowrap" :to="fullLink" @click="inbox.close()">全屏</NuxtLink>
    </div>

    <div ref="listEl" class="msgchat__list" @scroll.passive="onScroll">
      <p v-if="empty" class="msgchat__blank">还没有聊过，说句话试试。</p>
      <button
        v-if="hasMore"
        class="pill pill--quiet mc-older nowrap"
        type="button"
        :disabled="loadingOlder"
        @click="thread.loadOlder(listEl)"
      >
        {{ olderLabel }}
      </button>
      <template v-for="row in rows" :key="row.key">
        <p v-if="row.kind === 'day'" class="mc-day">{{ row.text }}</p>
        <div v-else class="mc-row" :class="{ 'mc-row--mine': isMine(row.msg.uid) }">
          <p v-if="row.msg.type === 4" class="mc-tip">{{ row.msg.text || '系统提示' }}</p>
          <template v-else>
            <a v-if="row.msg.type === 1 && shot(row.msg)" class="mc-shot" :href="shot(row.msg)" target="_blank" rel="noopener">
              <img :src="shot(row.msg)" alt="聊天图片" />
            </a>
            <p v-else-if="row.msg.type === 5" class="mc-bubble mc-bubble--pay">
              转账 {{ transfer(row.msg).amount }} 金币<template v-if="transfer(row.msg).remark">
                · {{ transfer(row.msg).remark }}</template>
            </p>
            <p v-else-if="row.msg.type === 2" class="mc-bubble mc-bubble--soft">语音消息（网页端暂不支持播放）</p>
            <p v-else-if="row.msg.type === 0" class="mc-bubble">{{ row.msg.text }}</p>
            <p v-else class="mc-bubble mc-bubble--soft">暂不支持的消息</p>
          </template>
          <span class="mc-time">{{ msgStamp(Number(row.msg.created || 0)) }}</span>
        </div>
      </template>
    </div>

    <form class="msgchat__form" @submit.prevent="submit">
      <input v-model="draft" class="mc-input" type="text" :maxlength="MSG_MAX_LENGTH" placeholder="发消息…" />
      <button class="pill pill--fill mc-send nowrap" type="submit" :disabled="sending">{{ sendLabel }}</button>
    </form>
  </div>
</template>
