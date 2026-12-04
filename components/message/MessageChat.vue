<script setup lang="ts">
/**
 * 消息面板里的内嵌会话：列表点某一行就地打开，不用跳页。
 * 气泡（ChatBubble）、输入区（ChatComposer）、翻旧消息与轮询（useChatView）都跟专属页同一份；
 * 「全屏」才去 `/chat/{id}`。面板保留双方头像，但缩到 28px，给气泡留出宽度。
 */
import type { StarChat, StarChatMsg } from '~/types/starpro'
import { dayLabel } from '~/utils/chatMsg'
import { userDisplayName } from '~/utils/mention'
import { initialUpper } from '~/utils/text'

const props = defineProps<{ chat: StarChat }>()
const emit = defineEmits<{ (e: 'back'): void }>()

const inbox = useMessages()
const auth = useAuth()
const { currencyName, transfer } = useAppInfo()

const chatid = computed(() => Number(props.chat.id || 0))
// 服务端 myChat 的 `uid` 是「对方」，`toid` 才是我；对方资料优先取 userJson，缺失时留 0
const peerUid = computed(() => Number(props.chat.userJson?.uid || 0))
const thread = useChatThreadCore(chatid.value, peerUid.value)
const { messages, empty, sending, uploading, hasMore, loadingOlder, note, notFollowed } = thread
/** 面板只列私聊，但 @[uid] 仍可能出现在正文里（App 私聊也允许提及） */
const { names } = useChatMentions(messages)

// 名字口径同 pages/chat/[id]/index.vue：screenName 优先，其次 name
const peerName = computed(
  () => userDisplayName(thread.peer.value) || userDisplayName(props.chat.userJson) || '对方'
)
const peerAvatar = computed(() => String(thread.peer.value?.avatar || props.chat.userJson?.avatar || ''))
const peerInitial = computed(() => initialUpper(peerName.value, '聊'))
/**
 * 返回按钮里的会话未读数。
 * 不能直接读 props.chat 上的未读字段：打开会话时 active 保存的是一份旧会话对象，
 * 已读后 chats 被替换成新对象。rowUnread 会按 uid/otherUnRead 取当前用户未读，
 * 并结合本地已读游标，服务端 myChat 的缓存未读也不会把它顶回来。
 */
const unreadCount = computed(() => inbox.rowUnread(props.chat))
/** 会话行属于当前账号才允许写已读；换号瞬间旧会话还挂在 DOM 上时不能替新账号盖章 */
const belongsToMe = computed(() => {
  const me = Number(auth.user?.uid || 0)
  const owner = Number(props.chat.toid || 0)
  return Boolean(me) && (!owner || owner === me)
})
const following = ref(false)
const ready = ref(false)
const lastCreated = computed(() => {
  const last = messages.value[messages.value.length - 1]
  return Number(last?.created || 0)
})

/** 打开会话或在会话里收到新消息时，把本地游标推到最新一条并回写服务端 */
function markReadNow() {
  if (!auth.logged || !belongsToMe.value) return
  // 以实际渲染到的最后一条为准；不要把会话行的 lastTime 当成已读点，
  // 否则列表已经收到、但消息页还没拉到的更新会被提前盖成已读。
  const at = lastCreated.value || Number(props.chat.lastTime || 0)
  inbox.markChatRead(chatid.value, at)
  void thread.setRead()
}
const myUid = computed(() => Number(auth.user?.uid || 0))
const isMine = (uid: number) => Number(uid) === myUid.value
const fullLink = computed(
  () => '/chat/' + chatid.value + '?uid=' + peerUid.value + '&name=' + encodeURIComponent(peerName.value)
)

/** 面板里没有群聊，头像只可能是自己或这一段私聊的对方 */
function faceOf(msg: StarChatMsg): { avatar: string; initial: string; name: string } {
  if (isMine(msg.uid)) {
    const me = auth.user
    const name = String(me?.screenName || me?.name || '我')
    return { avatar: String(me?.avatar || ''), initial: initialUpper(name, '我'), name }
  }
  return { avatar: peerAvatar.value, initial: peerInitial.value, name: peerName.value }
}

async function followPeer() {
  if (following.value) return
  following.value = true
  try {
    await thread.toggleFollow()
  } finally {
    following.value = false
  }
}

const view = useChatView({
  messages,
  hasMore,
  loadingOlder,
  loadOlder: (el) => thread.loadOlder(el),
  poll: () => thread.load()
})
const { listEl, rows, olderLabel, onScroll, toBottom, startPolling, stopPolling } = view
const sender = useChatSend(thread, toBottom)

/** 对方被封禁时服务端会拒收，先按页面同一口径灰掉输入 */
const banned = computed(() => Number(thread.peer.value?.bantime || 0) > 0)
const online = computed(() => Number(thread.peer.value?.isOnline ?? props.chat.userJson?.isOnline ?? 0) === 1)
const chatState = computed(() => (banned.value ? '暂时无法接收消息' : online.value ? '在线' : '私信对话'))

function leave() {
  // 返回前先落本地游标；只发 msgSetRead 不写本地时间，返回列表后又会被旧缓存顶成未读。
  markReadNow()
  emit('back')
  void thread.setRead()
}

/** 会话头部的关闭按钮：收起整个消息抽屉，先让 useChatThread 正常停轮询 */
function closePanel() {
  inbox.close()
}

onMounted(() => {
  toBottom()
  markReadNow()
  ready.value = true
  startPolling()
  void inbox.load().then(() => inbox.syncLive())
})

/** 轮询拿到新消息后立即清掉本地/服务端未读，别让角标在会话里继续涨 */
watch(() => messages.value.length, (n, prev) => {
  if (ready.value && n > prev) markReadNow()
})

onBeforeUnmount(() => {
  // 关闭整个抽屉时也要把当前最后一条记账；但登出/换号不能被当成「读过」
  if (ready.value && auth.logged && belongsToMe.value) markReadNow()
  stopPolling()
})
</script>

<template>
  <div class="msgchat">
    <header class="msgchat__bar">
      <button
        class="msgchat__back nowrap"
        :class="{ 'has-unread': unreadCount }"
        type="button"
        :aria-label="unreadCount ? `返回消息列表，${unreadCount} 条未读` : '返回消息列表'"
        @click="leave"
      >
        <AppIcon name="back" :size="18" />
        <span v-if="unreadCount" class="msgchat__unread">{{ unreadCount }}</span>
      </button>
      <ChatFace class="msgchat__face" :avatar="peerAvatar" :initial="peerInitial" :name="peerName" small />
      <span class="msgchat__identity">
        <span class="msgchat__who">{{ peerName }}</span>
        <span class="msgchat__state" :class="{ 'is-online': online, 'is-banned': banned }">
          <i aria-hidden="true" />
          {{ chatState }}
        </span>
      </span>
      <button
        v-if="notFollowed"
        class="msgchat__follow nowrap"
        type="button"
        :disabled="following"
        @click="followPeer"
      >
        {{ following ? '关注中' : '关注' }}
      </button>
      <NuxtLink class="msgchat__full nowrap" :to="fullLink" @click="inbox.close()">全屏</NuxtLink>
      <button class="msgchat__x nowrap" type="button" aria-label="收起消息" @click="closePanel">
        <AppIcon name="close" :size="17" />
      </button>
    </header>

    <button
      v-if="hasMore"
      class="pill pill--quiet ct-older nowrap"
      type="button"
      :disabled="loadingOlder"
      @click="thread.loadOlder(listEl)"
    >
      {{ olderLabel }}
    </button>

    <ol v-if="!empty" ref="listEl" class="ct-list msgchat__list" @scroll.passive="onScroll">
      <template v-for="row in rows" :key="row.key">
        <li v-if="row.showDay" class="ct-day">
          <span>{{ dayLabel(row.day) }}</span>
        </li>
        <ChatBubble
          :msg="row.msg"
          :mine="isMine(row.msg.uid)"
          :currency-name="currencyName"
          :names="names"
          :moderate="auth.isAdmin"
          @tap-transfer="thread.tapTransfer"
          @remove="thread.removeMessage(row.msg)"
        >
          <template #face>
            <ChatFace v-bind="faceOf(row.msg)" small />
          </template>
        </ChatBubble>
      </template>
    </ol>
    <p v-else class="ct-empty">还没有聊过，说句话试试。</p>

    <ChatComposer
      :disabled="!auth.logged || banned"
      :sending="sending"
      :uploading="uploading"
      :on-send="sender.sendText"
      :on-image="sender.sendImage"
      :on-voice="sender.sendVoice"
      :on-transfer="sender.sendTransfer"
      :transfer-min="transfer.min"
      :transfer-max="transfer.max"
      :transfer-enabled="transfer.enabled"
      :currency-name="currencyName"
    />
    <p v-if="note" class="ct-note">{{ note }}</p>
  </div>
</template>