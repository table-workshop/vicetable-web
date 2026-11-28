<script setup lang="ts">
/**
 * 会话详情（私聊收发）。对齐 App `pages/chat/chat.vue` 的语义：
 * 分页取最新一页、往上翻更早、3 秒轮询、进页与离开各调一次 `msgSetRead`、转账收发与领取。
 * 不做（都属「需要新增页面/协议」）：群聊、@ 提及选人、聊天记录页、
 * 拉黑/举报/删除聊天室（App 在 `pages/chat/info.vue`，网页端顶栏只保留「对方主页」）。
 */
import { dayLabel } from '~/utils/chatMsg'

/* /chat/1 → /chat/2 同组件复用，不按路径重建就会继续显示上一个会话 */
definePageMeta({ middleware: 'auth', key: route => route.path })

const route = useRoute()
const auth = useAuth()
const { currencyName, transfer } = useAppInfo()

const chatid = Number(route.params.id || 0)
const peerHint = Number(route.query.uid || 0)

if (!chatid) throw createError({ statusCode: 404, statusMessage: '会话不存在' })

const chat = await useChatThread(chatid, peerHint)
const { peer, peerUid, messages, hasMore, loadingOlder, sending, uploading, notFollowed, empty, note } = chat
const messagesBox = useMessages()

const fallbackName = String(route.query.name || '')
/** 举报/帮助页可以带一句预填内容（App chat.vue 的 text 参数） */
const draftText = String(route.query.text || '')
const name = computed(() => String(peer.value?.screenName || peer.value?.name || fallbackName || '对方'))
const avatar = computed(() => String(peer.value?.avatar || ''))
const initial = computed(() => (Array.from(name.value)[0] || '·').toUpperCase())
const banned = computed(() => Number(peer.value?.bantime || 0) > 0)
const myUid = computed(() => Number(auth.user?.uid || 0))

/** 面板里正在看同一个会话时由面板轮询，这里就不再重复请求 */
function panelOwnsThisChat(): boolean {
  const on = messagesBox.active.value
  return messagesBox.open.value && !!on && Number(on.id) === chatid
}

const view = useChatView({
  messages,
  hasMore,
  loadingOlder,
  loadOlder: (el) => chat.loadOlder(el),
  poll: () => {
    if (panelOwnsThisChat()) return
    return chat.load(false)
  }
})
const { listEl, rows, olderLabel, onScroll, toBottom, startPolling, stopPolling } = view

/** 进会话即标记已读，并把导航上的未读数同步刷新（服务端 setRead 后 unreadNum 归零） */
onMounted(() => {
  toBottom()
  messagesBox.markChatRead(chatid)
  void chat.setRead().then(() => messagesBox.load())
  startPolling()
})

onBeforeUnmount(() => {
  stopPolling()
  void chat.setRead()
})

async function onSend(text: string) {
  const ok = await chat.sendText(text)
  if (ok) toBottom(true)
  return ok
}

async function onVoice(file: File, duration: number) {
  const ok = await chat.sendVoice(file, duration)
  if (ok) await chat.load(false)
  return ok
}

async function onTransfer(amount: string, remark: string) {
  const ok = await chat.sendTransfer(amount, remark)
  if (ok) await chat.load(false)
  return ok
}

async function onImage(file: File) {
  const ok = await chat.sendImage(file)
  if (ok) toBottom(true)
  return ok
}

useHead({ title: () => name.value + ' · 私信 | ViceTable' })
</script>

<template>
  <main class="ct">
    <ChatHeader
      :chatid="chatid"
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
            :currency-name="currencyName"
            @tap-transfer="chat.tapTransfer"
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
      :disabled="!auth.logged || banned"
      :sending="sending"
      :uploading="uploading"
      :on-send="onSend"
      :on-image="onImage"
      :on-voice="onVoice"
      :on-transfer="onTransfer"
      :transfer-min="transfer.min"
      :transfer-max="transfer.max"
      :transfer-enabled="transfer.enabled"
      :currency-name="currencyName"
      :initial-text="draftText"
    />
  </main>
</template>
