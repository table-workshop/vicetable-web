<script setup lang="ts">
/**
 * 消息面板里的内嵌会话：列表点某一行就地打开，不用跳页。
 * 收发、翻旧消息、3 秒轮询都跟专属页一致（面板不能阉割）；「全屏」才去 `/chat/{id}`。
 */
import type { StarChat, StarChatMsg } from '~/types/starpro'
import { MSG_MAX_LENGTH, msgStamp, transferOf, dayLabel } from '~/utils/chatMsg'

const props = defineProps<{ chat: StarChat }>()
const emit = defineEmits<{ (e: 'back'): void }>()

const inbox = useMessages()
const auth = useAuth()

const chatid = computed(() => Number(props.chat.id || 0))
// 服务端 myChat 的 `uid` 是「我自己」，对方在 userJson.uid；缺失时留 0 让消息里认人
const peerUid = computed(() => Number(props.chat.userJson?.uid || 0))
const thread = useChatThreadCore(chatid.value, peerUid.value)
const { messages, empty, sending, uploading, hasMore, loadingOlder, note } = thread

const peerName = computed(() => thread.peer.value?.name || props.chat.userJson?.name || '对方')
const fullLink = computed(
  () => '/chat/' + chatid.value + '?uid=' + peerUid.value + '&name=' + encodeURIComponent(peerName.value)
)

const view = useChatView({
  messages,
  hasMore,
  loadingOlder,
  loadOlder: (el) => thread.loadOlder(el),
  poll: () => thread.load(false)
})
const { listEl, rows, olderLabel, onScroll, toBottom, startPolling, stopPolling } = view

const draft = ref('')
const sendLabel = computed(() => (sending.value ? '发送中' : '发送'))
const isMine = (uid: number) => Number(uid) === Number(auth.user?.uid || 0)
const shot = (msg: StarChatMsg) => String(msg.url || '')
const transfer = (msg: StarChatMsg) => transferOf(msg.text)
/** 对方被封禁时服务端会拒收，先按页面同一口径灰掉输入 */
const banned = computed(() => Number(thread.peer.value?.bantime || 0) > 0)

async function submit() {
  const text = draft.value
  if (!text.trim() || sending.value || banned.value) return
  if (await thread.sendText(text)) {
    draft.value = ''
    toBottom(true)
  }
}

function leave() {
  emit('back')
  void thread.setRead()
}

onMounted(() => {
  toBottom()
  inbox.markChatRead(chatid.value)
  void thread.setRead().then(() => inbox.load())
  startPolling()
})

onBeforeUnmount(stopPolling)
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
        <p v-if="row.showDay" class="mc-day">{{ dayLabel(row.day) }}</p>
        <div class="mc-row" :class="{ 'mc-row--mine': isMine(row.msg.uid) }">
          <p v-if="row.msg.type === 4" class="mc-tip">{{ row.msg.text || '系统提示' }}</p>
          <template v-else>
            <a
              v-if="row.msg.type === 1 && shot(row.msg)"
              class="mc-shot"
              :href="shot(row.msg)"
              target="_blank"
              rel="noopener"
            >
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
      <input v-model="draft" class="mc-input" type="text" :maxlength="MSG_MAX_LENGTH" placeholder="发消息…" :disabled="uploading || banned" />
      <button class="pill pill--fill mc-send nowrap" type="submit" :disabled="sending || banned">{{ sendLabel }}</button>
    </form>
    <p v-if="note" class="msgchat__note">{{ note }}</p>
  </div>
</template>
