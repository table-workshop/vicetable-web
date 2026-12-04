<template>
  <li class="msg-row">
    <a v-if="kind === 'chat' && chat" class="msg-row__link msg-row__link--chat" :href="href" @click="onOpen">
      <span class="msg-row__face msg-row__face--chat" aria-hidden="true">
        <img
          v-if="chat.userJson?.avatar && !broken"
          class="msg-row__img"
          :src="chat.userJson.avatar"
          :alt="chat.userJson?.name || '会话'"
          width="40"
          height="40"
          @error="broken = true"
        />
        <template v-else>{{ firstGlyph(chat.userJson?.name) }}</template>
        <span v-if="showUserOnline() && chat.userJson?.isOnline === 1" class="msg-row__dot" aria-hidden="true" />
      </span>
      <span class="msg-row__body">
        <span class="msg-row__top">
          <span class="msg-row__name">{{ chat.userJson?.name || '会话' }}</span>
          <span class="msg-row__time">{{ chatStamp(chat.lastTime) }}</span>
        </span>
        <span class="msg-row__pre">{{ chatPreview(chat) }}</span>
      </span>
      <span v-if="unread > 0" class="msg-row__badge">{{ unread > 99 ? '99+' : unread }}</span>
      <AppIcon v-else class="msg-row__arrow" name="chevron" :size="14" aria-hidden="true" />
    </a>

    <a v-else-if="kind === 'system'" class="msg-row__link" href="/messages/system" @click="onOpen">
      <span class="msg-row__face msg-row__face--system" aria-hidden="true">
        <AppIcon name="bell" :size="17" />
      </span>
      <span class="msg-row__body">
        <span class="msg-row__top">
          <span class="msg-row__name">系统消息</span>
          <span v-if="stamp" class="msg-row__time">{{ stamp }}</span>
        </span>
        <span class="msg-row__pre">{{ preview || '查看系统通知' }}</span>
      </span>
      <span v-if="unread > 0" class="msg-row__badge">{{ unread > 99 ? '99+' : unread }}</span>
      <AppIcon v-else class="msg-row__arrow" name="chevron" :size="14" aria-hidden="true" />
    </a>

    <a v-else class="msg-row__link" href="/messages/groups" @click="onOpen">
      <span class="msg-row__face msg-row__face--group" aria-hidden="true">
        <AppIcon name="message" :size="17" />
      </span>
      <span class="msg-row__body">
        <span class="msg-row__top">
          <span class="msg-row__name">群聊助手</span>
          <span v-if="stamp" class="msg-row__time">{{ stamp }}</span>
        </span>
        <span class="msg-row__pre">{{ preview || '所有群聊都收集在里面啦' }}</span>
      </span>
      <span v-if="unread > 0" class="msg-row__badge">{{ unread > 99 ? '99+' : unread }}</span>
      <AppIcon v-else class="msg-row__arrow" name="chevron" :size="14" aria-hidden="true" />
    </a>
  </li>
</template>

<script setup lang="ts">
/**
 * 消息列表的一行，三种形态（对齐 App `msg.vue` 的列表）：
 *  - `system` 系统消息：最后一条做预览，点进去是 `/messages/system` 通知列表
 *  - `group`  群聊助手：`isshowgroup==1` 时才有点进去是 `/messages/groups` 群聊列表
 *  - `chat`   私信会话：左键交给父组件就地打开，href 保留专属页地址，
 *             这样中键 / 右键「在新标签打开」拿到的就是 `/chat/{id}`
 */
import type { StarChat } from '~/types/starpro'
import { showUserOnline } from '~/utils/appSwitch'
import { chatPreview, chatStamp } from '~/utils/chatMsg'
import { firstGlyph } from '~/utils/text'

const props = defineProps<{
  kind: 'system' | 'group' | 'chat'
  chat?: StarChat
  stamp?: string
  preview?: string
  unread?: number
}>()

const emit = defineEmits<{ open: [] }>()

/** 头像挂了就退回首字母 */
const broken = ref(false)

const unread = computed(() => Number(props.unread || 0))

const href = computed(() => {
  const chat = props.chat
  if (!chat) return ''
  // 服务端 myChat 的 toid 是「我自己」，对方在 userJson.uid（见 SESSION_MEMO「消息抽屉」）
  // userJson 缺失时不能退到 chat.uid，那会链到当前用户自己
  const uid = Number(chat.userJson?.uid || 0)
  const name = encodeURIComponent(chat.userJson?.name || '')
  return '/chat/' + chat.id + (uid ? '?uid=' + uid + '&name=' + name : '')
})

/** 左键就地打开；带修饰键时交给浏览器（新标签 / 新窗口） */
function onOpen(e: MouseEvent) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  emit('open')
}
</script>
