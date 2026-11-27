<template>
  <Teleport to="body">
    <aside v-if="msg.open.value" id="msg-panel" class="msg" role="complementary" aria-label="消息">
      <header class="msg__head">
        <h2 class="msg__title">{{ msg.active.value ? '会话' : '消息' }}</h2>
        <div class="msg__acts">
          <button
            v-if="!msg.active.value"
            class="pill pill--quiet msg__mark nowrap"
            type="button"
            :disabled="msg.marking.value || !logged"
            @click="msg.markAllRead()"
          >
            {{ markLabel }}
          </button>
          <button class="msg__x" type="button" :aria-label="closeLabel" @click="msg.close()">×</button>
        </div>
      </header>

      <div v-if="msg.active.value && logged" class="msg__body msg__body--chat">
        <MessageChat :chat="msg.active.value" @back="msg.back()" />
      </div>

      <div v-else class="msg__body">
        <p v-if="!logged" class="msg__gate">
          <NuxtLink class="pill pill--fill nowrap" to="/login?from=/">去登录</NuxtLink>
          <span>登录后这里才有私信和通知。</span>
        </p>

        <template v-else>
          <MessageDigest :items="msg.digest.value" />

          <p v-if="msg.loading.value && !msg.loaded.value" class="msg__note">正在取消息…</p>

          <ul class="msg__list">
            <MessageRow kind="system" :stamp="systemStamp" :preview="systemPreview" :unread="systemUnread" @open="openSystem" />
            <MessageRow v-if="msg.groupOn.value" kind="group" preview="所有群聊都收集在里面啦" />
            <MessageRow
              v-for="chat in msg.chats.value"
              :key="chat.id"
              kind="chat"
              :chat="chat"
              :unread="msg.rowUnread(chat)"
              @open="msg.openChat(chat)"
            />
          </ul>

          <p v-if="msg.empty.value" class="msg__note">还没有人和你私信。</p>
          <p class="msg__tail">会话可以直接点开。系统通知已经能看；关注列表、群聊列表要先做对应页面，这里先标待开放。</p>
        </template>

        <p v-if="msg.note.value" class="msg__note msg__note--live">{{ msg.note.value }}</p>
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
const markLabel = computed(() => (msg.marking.value ? '标记中' : '全部已读'))
const closeLabel = computed(() => (msg.open.value ? '收起消息' : '打开消息'))
const systemPreview = computed(() => msg.systemPreview.value)
const systemUnread = computed(() => Number(msg.unread.value.system || 0))
const systemStamp = computed(() => (msg.system.value?.created ? chatStamp(msg.system.value.created) : ''))

/** 系统通知列表是独立页：先收抽屉，再整页跳过去 */
function openSystem() {
  msg.close()
  navigateTo('/messages/system')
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

/** 收起面板时回到列表（下次打开还是从消息总览开始） */
watch(() => msg.open.value, (on) => {
  if (!on) msg.back()
})

watch(() => msg.open.value, (on) => {
  syncScrollLock()
  if (on) msg.load()
})

watch(narrow, syncScrollLock)

/**
 * 登录态是客户端才确定的（插件里 await 一次 /api/auth/session），
 * 而 layout 在登录跳转时不会重建 → `onMounted` 那次可能还看不到登录态，
 * 导航上的未读数字就会一直是空的。所以登录后要补一次。
 */
watch(() => auth.logged, (on) => {
  if (on) {
    msg.load()
    return
  }
  msg.reset()
})

/** 换账号时读态按 uid 换一份 */
watch(() => auth.user?.uid, () => {
  msg.hydrateRead()
  if (auth.logged) msg.load()
})

onMounted(() => {
  msg.hydrateRead()
  mq = window.matchMedia('(max-width: 64rem)')
  syncNarrow()
  mq.addEventListener('change', syncNarrow)
  window.addEventListener('keydown', onKey)
  if (auth.logged) msg.load()
})

onBeforeUnmount(() => {
  mq?.removeEventListener('change', syncNarrow)
  window.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
})
</script>
