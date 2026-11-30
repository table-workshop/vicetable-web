<script setup lang="ts">
/**
 * 消息面板里的内嵌会话：列表点某一行就地打开，不用跳页。
 * 气泡（ChatBubble）、输入区（ChatComposer）、翻旧消息与轮询（useChatView）都跟专属页同一份；
 * 「全屏」才去 `/chat/{id}`。面板不带头像列：窄抽屉里一条头像列吃掉 36px 不值。
 */
import type { StarChat } from '~/types/starpro'
import { dayLabel } from '~/utils/chatMsg'
import { userDisplayName } from '~/utils/mention'

const props = defineProps<{ chat: StarChat }>()
const emit = defineEmits<{ (e: 'back'): void }>()

const inbox = useMessages()
const auth = useAuth()
const { currencyName, transfer } = useAppInfo()

const chatid = computed(() => Number(props.chat.id || 0))
// 服务端 myChat 的 `uid` 是「我自己」，对方在 userJson.uid；缺失时留 0 让消息里认人
const peerUid = computed(() => Number(props.chat.userJson?.uid || 0))
const thread = useChatThreadCore(chatid.value, peerUid.value)
const { messages, empty, sending, uploading, hasMore, loadingOlder, note } = thread
/** 面板只列私聊，但 @[uid] 仍可能出现在正文里（App 私聊也允许提及） */
const { names } = useChatMentions(messages)

// 名字口径同 pages/chat/[id]/index.vue：screenName 优先，其次 name
const peerName = computed(
  () => userDisplayName(thread.peer.value) || userDisplayName(props.chat.userJson) || '对方'
)
const fullLink = computed(
  () => '/chat/' + chatid.value + '?uid=' + peerUid.value + '&name=' + encodeURIComponent(peerName.value)
)

const view = useChatView({
  messages,
  hasMore,
  loadingOlder,
  loadOlder: (el) => thread.loadOlder(el),
  poll: () => thread.load()
})
const { listEl, rows, olderLabel, onScroll, toBottom, startPolling, stopPolling } = view
const sender = useChatSend(thread, toBottom)

const myUid = computed(() => Number(auth.user?.uid || 0))
const isMine = (uid: number) => Number(uid) === myUid.value
/** 对方被封禁时服务端会拒收，先按页面同一口径灰掉输入 */
const banned = computed(() => Number(thread.peer.value?.bantime || 0) > 0)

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
      <button class="msgchat__back nowrap" type="button" @click="leave"><AppIcon name="back" :size="15" /> 返回</button>
      <span class="msgchat__who">{{ peerName }}</span>
      <NuxtLink class="msgchat__full nowrap" :to="fullLink" @click="inbox.close()">全屏</NuxtLink>
    </div>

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
        />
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