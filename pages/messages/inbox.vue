<script setup lang="ts">
/**
 * 消息中心。
 *
 * 这是所有消息入口真正落地的首页：
 *  - 默认：私信 / 群聊 / 系统 / 互动 / 资产 / 关注 的聚合入口 + 最近私信
 *  - `?type=interaction|finance`：保留原来的互动 / 资产消息列表
 *
 * 消息详情仍在各自的页面里；这里不自动把任何消息标记已读。
 */
import { chatPreview, chatStamp } from '~/utils/chatMsg'
import { firstGlyph } from '~/utils/text'
import { systemTimeParts } from '~/utils/systemInbox'
import { showUserOnline } from '~/utils/appSwitch'

definePageMeta({ middleware: 'auth', key: route => route.fullPath })

type FeedKind = 'interaction' | 'finance'

const route = useRoute()
const msg = useMessages()

const feedKind = computed<FeedKind | null>(() => {
  const type = String(route.query.type || '')
  if (type === 'finance') return 'finance'
  if (type === 'interaction') return 'interaction'
  return null
})

if (!feedKind.value) await msg.load()

useHead(() => ({ title: '消息中心 · ViceTable' }))

const privateUnread = computed(() =>
  msg.chats.value.reduce((sum, chat) => sum + msg.rowUnread(chat), 0)
)
const interactionUnread = computed(() => Number(msg.unread.value.comment || 0) + Number(msg.unread.value.atMention || 0))
const noticeUnread = computed(() => Number(msg.unread.value.system || 0) + Number(msg.groupUnread.value || 0))

const channels = computed(() => [
  {
    key: 'chat',
    icon: 'message',
    label: '私信',
    hint: '一对一对话与最近消息',
    count: privateUnread.value,
    unit: '条未读',
    to: '#mcx-chats'
  },
  {
    key: 'group',
    icon: 'users',
    label: '群聊助手',
    hint: '所有群聊，按最近消息排',
    count: Number(msg.groupUnread.value || 0),
    unit: '条未读',
    to: '/messages/groups'
  },
  {
    key: 'system',
    icon: 'bell',
    label: '系统通知',
    hint: '站点公告与管理员消息',
    count: Number(msg.unread.value.system || 0),
    unit: '条未读',
    to: '/messages/system'
  },
  {
    key: 'interaction',
    icon: 'comment',
    label: '互动消息',
    hint: '评论、回复和 @ 你',
    count: interactionUnread.value,
    unit: '条未读',
    to: '/messages/inbox?type=interaction'
  },
  {
    key: 'finance',
    icon: 'wallet',
    label: '资产消息',
    hint: '打赏、充值与收支',
    count: Number(msg.unread.value.finance || 0),
    unit: '条未读',
    to: '/messages/inbox?type=finance'
  },
  {
    key: 'fan',
    icon: 'user',
    label: '新增关注',
    hint: '最近关注你的人',
    count: Number(msg.unread.value.fan || 0),
    unit: '条新关注',
    to: '/me/fans'
  }
])

const recentChats = computed(() =>
  msg.chats.value.slice(0, 6).map((chat) => {
    const name = chat.userJson?.name || '会话'
    const uid = Number(chat.userJson?.uid || 0)
    const query = uid ? `?uid=${uid}&name=${encodeURIComponent(name)}` : ''
    return {
      id: chat.id,
      name,
      avatar: chat.userJson?.avatar || '',
      glyph: firstGlyph(name),
      online: showUserOnline() && chat.userJson?.isOnline === 1,
      preview: chatPreview(chat),
      stamp: chatStamp(chat.lastTime),
      unread: msg.rowUnread(chat),
      to: `/chat/${chat.id}${query}`
    }
  })
)

const system = computed(() => msg.system.value)
const systemDate = computed(() => {
  if (!system.value?.created) return ''
  const time = systemTimeParts(system.value.created)
  return `${time.dayLabel} ${time.timeLabel}`
})
const systemPreview = computed(() => msg.systemPreview.value)

const statUnread = computed(() => msg.unreadTotal.value)
const statChats = computed(() => msg.chats.value.length)
const statGroups = computed(() => msg.groups.value.length)

function hideBrokenAvatar(event: Event) {
  const img = event.target as HTMLImageElement | null
  if (img) img.style.display = 'none'
}

function markAll() {
  void msg.markAllRead()
}

function openPanel() {
  msg.toggle()
}
</script>

<template>
  <MessageFeed v-if="feedKind" :key="feedKind" :kind="feedKind" />

  <main v-else class="mcx">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '消息' }]" />

    <section class="mcx-hero">
      <div class="mcx-hero__inner">
        <div class="mcx-hero__copy">
          <p class="mcx-eyebrow"><span class="mcx-pulse" aria-hidden="true"></span>MESSAGE CENTER · 消息中枢</p>
          <h1 class="mcx-title">消息中心</h1>
          <p class="mcx-lede">私信、群聊、系统通知、互动和资产消息，都在这里收口。想回哪一条，就从这里进。</p>

          <dl class="mcx-stats">
            <div class="mcx-stat" :class="{ 'is-hot': statUnread > 0 }">
              <dt>未读</dt>
              <dd>{{ statUnread }}</dd>
            </div>
            <div class="mcx-stat">
              <dt>私信会话</dt>
              <dd>{{ statChats }}</dd>
            </div>
            <div class="mcx-stat">
              <dt>群聊</dt>
              <dd>{{ statGroups }}</dd>
            </div>
          </dl>
        </div>

        <div class="mcx-radar" aria-hidden="true">
          <span class="mcx-radar__ring mcx-radar__ring--outer"></span>
          <span class="mcx-radar__ring mcx-radar__ring--inner"></span>
          <span class="mcx-radar__core"><AppIcon name="bell" :size="30" /></span>
          <span class="mcx-radar__tag">ALL CHANNELS</span>
        </div>
      </div>
    </section>

    <section class="mcx-channels" aria-label="消息分类入口">
      <NuxtLink
        v-for="channel in channels"
        :key="channel.key"
        class="mcx-channel"
        :class="{ 'is-hot': channel.count > 0 }"
        :to="channel.to"
      >
        <span class="mcx-channel__icon" aria-hidden="true"><AppIcon :name="channel.icon" :size="18" /></span>
        <span class="mcx-channel__body">
          <span class="mcx-channel__top">
            <span class="mcx-channel__label">{{ channel.label }}</span>
            <span v-if="channel.count > 0" class="mcx-channel__count">{{ channel.count > 99 ? '99+' : channel.count }}</span>
            <AppIcon v-else class="mcx-channel__arrow" name="chevron" :size="14" aria-hidden="true" />
          </span>
          <span class="mcx-channel__hint">{{ channel.hint }}</span>
          <span class="mcx-channel__unit">{{ channel.count > 0 ? `${channel.count} ${channel.unit}` : '暂无未读' }}</span>
        </span>
      </NuxtLink>
    </section>

    <div class="mcx-grid">
      <section id="mcx-chats" class="mcx-panel" aria-labelledby="mcx-chats-title">
        <header class="mcx-panel__head">
          <div>
            <p class="mcx-kicker">RECENT CHATS</p>
            <h2 id="mcx-chats-title" class="mcx-panel__title">最近私信</h2>
          </div>
          <button class="mcx-panel__action" type="button" @click="openPanel">
            打开消息面板
            <AppIcon name="chevron" :size="14" aria-hidden="true" />
          </button>
        </header>

        <ul v-if="recentChats.length" class="mcx-chat-list">
          <li v-for="chat in recentChats" :key="chat.id" class="mcx-chat">
            <NuxtLink class="mcx-chat__link" :to="chat.to">
              <span class="mcx-chat__avatar" aria-hidden="true">
                <span>{{ chat.glyph }}</span>
                <img v-if="chat.avatar" :src="chat.avatar" alt="" loading="lazy" @error="hideBrokenAvatar" />
                <span v-if="chat.online" class="mcx-chat__online"></span>
              </span>
              <span class="mcx-chat__body">
                <span class="mcx-chat__top">
                  <span class="mcx-chat__name">{{ chat.name }}</span>
                  <span class="mcx-chat__stamp">{{ chat.stamp }}</span>
                </span>
                <span class="mcx-chat__preview">{{ chat.preview }}</span>
              </span>
              <span v-if="chat.unread > 0" class="mcx-chat__badge">{{ chat.unread > 99 ? '99+' : chat.unread }}</span>
              <AppIcon v-else class="mcx-chat__chevron" name="chevron" :size="15" aria-hidden="true" />
            </NuxtLink>
          </li>
        </ul>

        <div v-else class="mcx-empty">
          <span class="mcx-empty__icon" aria-hidden="true"><AppIcon name="message" :size="22" /></span>
          <p>还没有私信。去圈子里找人聊两句，消息会出现在这里。</p>
          <NuxtLink class="mcx-empty__link" to="/sections">去逛圈子 <AppIcon name="chevron" :size="13" /></NuxtLink>
        </div>
      </section>

      <aside class="mcx-side">
        <section class="mcx-brief" aria-labelledby="mcx-notice-title">
          <div class="mcx-brief__head">
            <div>
              <p class="mcx-kicker">NOTICE</p>
              <h2 id="mcx-notice-title" class="mcx-brief__title">最新通知</h2>
            </div>
            <span class="mcx-brief__icon" aria-hidden="true"><AppIcon name="bell" :size="17" /></span>
          </div>
          <p class="mcx-brief__text">{{ systemPreview }}</p>
          <p v-if="systemDate" class="mcx-brief__meta">{{ systemDate }}</p>
          <NuxtLink class="mcx-brief__link" to="/messages/system">
            查看全部系统通知 <AppIcon name="chevron" :size="13" />
          </NuxtLink>
        </section>

        <section class="mcx-brief mcx-brief--accent" aria-labelledby="mcx-read-title">
          <p class="mcx-kicker">MESSAGE CARE</p>
          <h2 id="mcx-read-title" class="mcx-brief__title">把未读收个尾</h2>
          <p class="mcx-brief__text">
            {{ statUnread > 0 ? `还有 ${statUnread} 条消息没看。` : '所有消息都读完了，去聊点新的。' }}
          </p>
          <div class="mcx-brief__actions">
            <button class="mcx-button mcx-button--fill" type="button" :disabled="statUnread === 0 || msg.marking.value" @click="markAll">
              {{ msg.marking.value ? '标记中…' : '全部已读' }}
            </button>
            <button class="mcx-button" type="button" @click="openPanel">打开面板</button>
          </div>
          <p class="mcx-brief__meta">消息面板会实时同步新私信和通知</p>
        </section>
      </aside>
    </div>
  </main>
</template>
