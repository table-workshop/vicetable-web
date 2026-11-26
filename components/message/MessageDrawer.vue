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
          <ul class="msg__digest">
            <li v-for="item in msg.digest.value" :key="item.key" class="msg-cell">
              <span class="msg-cell__num">{{ item.count > 99 ? '99+' : item.count }}</span>
              <span class="msg-cell__k">{{ item.label }}</span>
              <span class="msg-cell__hint">{{ item.hint }}</span>
              <span class="msg-soon">待开放</span>
            </li>
          </ul>

          <p v-if="msg.loading.value && !msg.loaded.value" class="msg__note">正在取消息…</p>

          <ul class="msg__list">
            <li class="msg-row">
              <span class="msg-row__face msg-row__face--system" aria-hidden="true">系</span>
              <span class="msg-row__body">
                <span class="msg-row__top">
                  <span class="msg-row__name">系统消息</span>
                  <span v-if="systemStamp" class="msg-row__time">{{ systemStamp }}</span>
                </span>
                <span class="msg-row__pre">{{ systemPreview }}</span>
              </span>
              <span v-if="systemUnread" class="msg-row__badge">{{ systemUnread > 99 ? '99+' : systemUnread }}</span>
              <span v-else class="msg-soon">待开放</span>
            </li>

            <li v-if="msg.groupOn.value" class="msg-row">
              <span class="msg-row__face msg-row__face--group" aria-hidden="true">群</span>
              <span class="msg-row__body">
                <span class="msg-row__top">
                  <span class="msg-row__name">群聊助手</span>
                </span>
                <span class="msg-row__pre">所有群聊都收集在里面啦</span>
              </span>
              <span class="msg-soon">待开放</span>
            </li>

            <li v-for="chat in msg.chats.value" :key="chat.id" class="msg-row">
              <a class="msg-row__link" :href="chatLink(chat)" @click.prevent="msg.openChat(chat)">
              <span class="msg-row__face">
                <img
                  v-if="chat.userJson?.avatar && !broken.has(chat.id)"
                  class="msg-row__img"
                  :src="chat.userJson.avatar"
                  :alt="chat.userJson?.name || '会话'"
                  width="44"
                  height="44"
                  @error="broken.add(chat.id)"
                />
                <template v-if="!chat.userJson?.avatar || broken.has(chat.id)">{{ initialOf(chat.userJson?.name) }}</template>
                <span v-if="chat.userJson?.isOnline === 1" class="msg-row__dot" aria-hidden="true" />
              </span>
              <span class="msg-row__body">
                <span class="msg-row__top">
                  <span class="msg-row__name">{{ chat.userJson?.name || '会话' }}</span>
                  <span class="msg-row__time">{{ chatStamp(chat.lastTime) }}</span>
                </span>
                <span class="msg-row__pre">{{ chatPreview(chat) }}</span>
              </span>
              <span v-if="msg.rowUnread(chat) > 0" class="msg-row__badge">{{ msg.rowUnread(chat) > 99 ? '99+' : msg.rowUnread(chat) }}</span>
              <span v-else class="msg-row__blank" aria-hidden="true" />
              </a>
            </li>
          </ul>

          <p v-if="msg.empty.value" class="msg__note">还没有人和你私信。</p>
          <p class="msg__tail">会话可以直接点开。关注列表、系统通知详情、群聊列表要先做对应页面，这里先标待开放。</p>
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
 * 取数在 `composables/useMessages.ts`；这里只管界面与开合。
 *
 * 形态：**不挡首页**。面板贴着右边固定，同时给整页让出等宽的位置（`.shell--msg`），
 * 所以首页照样能滚、能点、能跳；不是模态框，没有遮罩，也不锁 body 滚动。
 * 只有窄屏（≤64rem）没地方让位时才退化成整屏抽屉，那时才锁滚动。
 */
import { chatPreview, chatStamp } from '~/composables/useMessages'

const auth = useAuth()
const msg = useMessages()

const logged = computed(() => auth.logged)
/** 头像挂了就退回首字母（reactive Set 才能触发重渲染） */
const broken = reactive(new Set<number>())
const markLabel = computed(() => (msg.marking.value ? '标记中' : '全部已读'))
const closeLabel = computed(() => (msg.open.value ? '收起消息' : '打开消息'))
const systemPreview = computed(() => msg.systemPreview.value)
const systemUnread = computed(() => Number(msg.unread.value.system || 0))
/**
 * 左键在面板里就地打开会话；href 仍是专属页面的地址，
 * 这样中键 / 右键「在新标签打开」拿到的就是 `/chat/{id}`。
 */
function chatLink(chat: { id: number; toid?: number; userJson?: { uid?: number; name?: string } }) {
  const uid = Number(chat.toid || chat.userJson?.uid || 0)
  const name = encodeURIComponent(chat.userJson?.name || '')
  return '/chat/' + chat.id + '?uid=' + uid + '&name=' + name
}

const systemStamp = computed(() => (msg.system.value?.created ? chatStamp(msg.system.value.created) : ''))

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

function initialOf(name?: string) {
  return (name || '·').trim().charAt(0).toUpperCase()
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

/** 换账号（退出再登录）时，「已读到哪」是按 uid 存的，要跟着换一份 */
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
