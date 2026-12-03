<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '消息', to: '/messages/inbox' }, { label: '聊天信息', to: `/chat/${chatid}/info` }, { label: '历史聊天消息' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">历史聊天消息</h1>
    </header>

    <form class="searchbox searchbox--compact mlist__search" role="search" @submit.prevent="submitSearch">
      <AppIcon class="searchbox__icon" name="search" :size="16" />
      <input
        v-model="text"
        type="search"
        placeholder="输入搜索关键字"
        aria-label="搜索聊天记录"
        @input="onInput"
      />
      <button v-if="text" class="searchbox__clear" type="button" aria-label="清空搜索" @click="text = ''">
        <AppIcon name="close" :size="13" />
      </button>
      <button class="searchbox__submit" type="submit" :disabled="loading">搜索</button>
    </form>

    <p v-if="note" class="mlist__note">{{ note }}</p>
    <p v-if="loading && !loaded" class="mlist__state">正在取聊天记录…</p>
    <p v-else-if="loaded && !rows.length" class="mlist__state">
      {{ keyword ? '没有匹配的消息。' : '这个会话还没有聊天记录。' }}
    </p>

    <template v-else-if="rows.length">
      <ol class="chist">
        <ChatBubble
          v-for="msg in rows"
          :key="chatMsgKey(msg)"
          :msg="msg"
          :mine="false"
          :currency-name="currencyName"
          :names="names"
          :group="isGroup"
          :sender="nameOf(msg)"
          :stamp="shanghaiFull(Number(msg.created || 0))"
          @tap-transfer="goChat"
        >
          <template #face>
            <NuxtLink v-if="linkUid(msg)" class="ct-face-link" :to="`/user/${linkUid(msg)}?from=chat`">
              <ChatFace
                :avatar="String(msg.userJson?.avatar || '')"
                :initial="initialUpper(msg.userJson?.name, '聊')"
                :name="nameOf(msg)"
                small
              />
            </NuxtLink>
            <ChatFace
              v-else
              :avatar="String(msg.userJson?.avatar || '')"
              :initial="initialUpper(msg.userJson?.name, '聊')"
              :name="nameOf(msg)"
              small
            />
          </template>
        </ChatBubble>
      </ol>

      <button v-if="!done" class="mlist__more" type="button" :disabled="loading" @click="more">
        {{ loading ? '正在加载…' : '加载更多' }}
      </button>
    </template>
  </main>
</template>

<script setup lang="ts">
/**
 * 历史聊天消息。对齐 App `pages/chat/history.vue`：
 * `SProChat/msgList{chatid,limit:10,page,searchKey}` 分页 + 关键字搜索，每行头像/昵称/正文/时间。
 * 只从私聊的「聊天信息」进（App 同），群聊不挂这个入口。
 * 每页上游按时间正序回，`useChatHistory` 逐页倒排后追加，列表整体新→旧。
 */
import type { StarChatMsg } from '~/types/starpro'
import { chatMsgKey } from '~/utils/chatMsg'
import { userDisplayName } from '~/utils/mention'
import { initialUpper } from '~/utils/text'
import { shanghaiFull } from '~/utils/time'

definePageMeta({ middleware: 'auth', key: route => route.path })

const route = useRoute()
const auth = useAuth()
const chatid = Number(route.params.id)
if (!Number.isFinite(chatid) || chatid <= 0) {
  throw createError({ statusCode: 404, statusMessage: '这个会话不存在' })
}

const { currencyName } = useAppInfo()
const { data: room } = await useChatRoom(chatid)
if (!room.value) throw createError({ statusCode: 404, statusMessage: '这个会话不存在' })

const isGroup = computed(() => Number(room.value?.type || 0) === 1)
const peerName = computed(() => userDisplayName(room.value?.userJson) || '对方')

const { rows, loading, loaded, done, note, keyword, more, search } = useChatHistory(chatid)
const { names } = useChatMentions(rows)

const text = ref('')
let timer: ReturnType<typeof setTimeout> | null = null

function onInput() {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => void search(text.value), 350)
}
function submitSearch() {
  if (timer) clearTimeout(timer)
  void search(text.value)
}
onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
})

onMounted(() => {
  void search('')
})

const myUid = computed(() => Number(auth.user?.uid || 0))
function nameOf(msg: StarChatMsg): string {
  const who = userDisplayName(msg.userJson)
  if (who) return who
  if (Number(msg.uid || 0) === myUid.value) return '我'
  return isGroup.value ? '群成员' : peerName.value
}
/** 群聊里链到发言人主页；自己发的不链；私聊只有对端一个人，不重复链 */
function linkUid(msg: StarChatMsg): number {
  const uid = Number(msg.userJson?.uid || 0)
  if (!uid || uid === myUid.value || !isGroup.value) return 0
  return uid
}

/** 历史页不直接领取转账：点卡片回会话，在会话里领取或看状态（App 历史页也只展示记录） */
function goChat() {
  void navigateTo(`/chat/${chatid}`)
}

useHead({ title: '历史聊天消息 · ViceTable' })
</script>