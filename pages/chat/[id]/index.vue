<script setup lang="ts">
/**
 * 会话详情（私聊与群聊收发共用这一页，靠 `groupInfo` 分辨）。对齐 App `pages/chat/chat.vue`：
 * 分页取最新一页、往上翻更早、3 秒轮询、进页与离开各调一次 `msgSetRead`、转账收发与领取。
 * 群聊差异：顶栏不显示在线状态、只透出全体禁言；头像按每条消息的发言人出；@ 提及选人（同 App 仅群聊）；
 * 转账入口只在私聊（App 同）。管理员看得到每条消息的「删除」，全体禁言与改群资料在聊天信息页。
 * 不做：分享面板（App sharePick 走 uni.share 系统面板，网页端没有等价接口）。
 */
import { dayLabel } from '~/utils/chatMsg'
import { firstGlyph, initialUpper } from '~/utils/text'
import type { StarChatMsg } from '~/types/starpro'

/* /chat/1 → /chat/2 同组件复用，不按路径重建就会继续显示上一个会话 */
definePageMeta({ middleware: 'auth', key: route => route.path })

const route = useRoute()
const auth = useAuth()
const { currencyName, transfer } = useAppInfo()

const chatid = Number(route.params.id || 0)
const peerHint = Number(route.query.uid || 0)

if (!chatid) throw createError({ statusCode: 404, statusMessage: '会话不存在' })

const chat = await useChatThread(chatid, peerHint)
const {
  peer,
  peerUid,
  isGroup,
  groupName,
  groupAvatar,
  groupBanned,
  messages,
  hasMore,
  loadingOlder,
  sending,
  uploading,
  notFollowed,
  empty,
  note
} = chat
const messagesBox = useMessages()
/** @[uid] 的昵称：消息作者 + 我 + 选人缓存，缺的按 userInfo 补（见 useChatMentions） */
const { names } = useChatMentions(messages)

const fallbackName = String(route.query.name || '')
/** 举报/帮助页可以带一句预填内容（App chat.vue 的 text 参数） */
const draftText = String(route.query.text || '')
const name = computed(() =>
  isGroup.value ? groupName.value : String(peer.value?.screenName || peer.value?.name || fallbackName || '对方')
)
const avatar = computed(() => (isGroup.value ? groupAvatar.value : String(peer.value?.avatar || '')))
const initial = computed(() => initialUpper(name.value, '聊'))
const banned = computed(() => Number(peer.value?.bantime || 0) > 0)
const myUid = computed(() => Number(auth.user?.uid || 0))

/** 自己的消息用自己的头像；群聊别人的取发言人，私聊别人的取对端 */
function faceOf(msg: StarChatMsg): { avatar: string; initial: string; name: string } {
  if (Number(msg.uid) === myUid.value) {
    const me = auth.user
    const meName = String(me?.screenName || me?.name || '我')
    return {
      avatar: String(me?.avatar || ''),
      initial: initialUpper(meName, '我'),
      name: meName
    }
  }
  if (!isGroup.value) return { avatar: avatar.value, initial: initial.value, name: name.value }
  const u = msg.userJson
  return {
    avatar: String(u?.avatar || ''),
    initial: firstGlyph(u?.name, '群'),
    name: String(u?.name || '群成员')
  }
}

/** 头像点进主页：群聊只给「别人发的」链到发言人，私聊只给对端 */
function faceHref(msg: StarChatMsg): string {
  if (Number(msg.uid) === myUid.value) return ''
  const uid = isGroup.value ? Number(msg.userJson?.uid || 0) : peerUid.value
  return uid ? `/user/${uid}?from=chat` : ''
}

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
    return chat.load()
  }
})
const { listEl, rows, olderLabel, onScroll, toBottom, startPolling, stopPolling } = view
const sender = useChatSend(chat, toBottom)

const lastCreated = computed(() => {
  const last = messages.value[messages.value.length - 1]
  return Number(last?.created || 0)
})

/**
 * 进会话/收到新消息时把本地游标推到最新一条，再回写服务端。
 * 只调 setRead 不记本地时间时，服务端 myChat 的旧缓存会让角标在返回后重新亮起来。
 */
function markReadNow() {
  // 群聊的未读在 allChat 的 myUnRead 上，不属于私信会话列表；不要往私信读游标里写群 id。
  if (auth.logged && !isGroup.value) messagesBox.markChatRead(chatid, lastCreated.value)
  void chat.setRead().then(() => {
    if (!isGroup.value && auth.logged) void messagesBox.syncLive()
  })
}

/** 进会话即标记已读，并把导航上的未读数同步刷新（服务端 setRead 后 unreadNum 归零） */
onMounted(() => {
  toBottom()
  markReadNow()
  if (!isGroup.value) void messagesBox.load().then(() => messagesBox.syncLive())
  startPolling()
})

/** 3 秒轮询拿到新消息后，会话内立即清未读；不能只等离开时再 setRead */
watch(lastCreated, (next, prev) => {
  if (next > prev) markReadNow()
})

/**
 * 登录态在 SSR 后 hydrate 才就绪；如果 onMounted 时还没有 uid，
 * 这次进入会话的立即已读会漏掉。登录态就绪后补一次。
 */
watch(() => auth.logged, (on) => {
  if (on) markReadNow()
})

onBeforeUnmount(() => {
  stopPolling()
  if (auth.logged && !isGroup.value) messagesBox.markChatRead(chatid, lastCreated.value)
  void chat.setRead()
})



useHead({ title: () => name.value + (isGroup.value ? ' · 群聊' : ' · 私信') + ' · ViceTable' })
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
      :group="isGroup"
      :muted="groupBanned"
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
            :currency-name="currencyName"
            :group="isGroup"
            :names="names"
            :moderate="auth.isAdmin"
            @tap-transfer="chat.tapTransfer"
            @remove="chat.removeMessage(row.msg)"
          >
            <template #face>
              <NuxtLink v-if="faceHref(row.msg)" :to="faceHref(row.msg)" class="ct-face-link">
                <ChatFace v-bind="faceOf(row.msg)" small />
              </NuxtLink>
              <ChatFace v-else v-bind="faceOf(row.msg)" small />
            </template>
          </ChatBubble>
        </template>
      </ol>
      <p v-else class="ct-empty">还没有消息，先打个招呼吧。</p>

      <p v-if="note" class="ct-note">{{ note }}</p>
    </section>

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
      :transfer-enabled="transfer.enabled && !isGroup"
      :currency-name="currencyName"
      :initial-text="draftText"
      :is-group="isGroup"
    />
  </main>
</template>
