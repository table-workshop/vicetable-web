<script setup lang="ts">
/**
 * 互动消息 / 资产消息 —— App `pages/inbox/message.vue?type=postComment|finance` 的网页版。
 * 互动消息在 App 里是 postComment + comment + mention 三路合并倒序，这里沿用同一取数规则；
 * 行内跳转按 `utils/systemInbox.ts:inboxTarget`（文章版块网页端没有，mention 回落发件人主页）。
 */
import { useInboxFeed } from '~/composables/useInboxFeed'
import { collectMentionUids } from '~/utils/mention'
import { firstGlyph } from '~/utils/text'
import {
  inboxPics,
  inboxRefTitle,
  inboxTarget,
  inboxTextHtml,
  inboxUserTags,
  systemSenderName,
  systemTimeParts
} from '~/utils/systemInbox'
import type { StarInboxItem } from '~/types/starpro'

definePageMeta({ middleware: 'auth', key: route => route.fullPath })

const route = useRoute()
const kind = computed(() => (String(route.query.type || '') === 'finance' ? 'finance' : 'interaction'))
const feed = await useInboxFeed(kind.value)
const { items, loading, marking, loaded, hasMore, note, readDone, more, markRead } = feed

await feed.load()

const badges = useUserBadges()
const mentionNames = ref<Record<string, string>>({})
const mentionTextKey = computed(() =>
  items.value.map((item) => `${item.text || ''}|${item.spaceJson?.text || ''}`).join('||')
)

/** 互动消息里的 @[uid] 同样要按 userInfo 补齐，不能显示「用户2」 */
async function hydrateMentionNames() {
  const uids = collectMentionUids(
    items.value.flatMap((item) => [item.text, item.spaceJson?.text])
  )
  if (!uids.length) {
    mentionNames.value = {}
    return
  }
  await badges.ensure(uids)
  mentionNames.value = Object.fromEntries(uids.map((uid) => [String(uid), badges.displayName(uid)]))
}
await hydrateMentionNames()
watch(mentionTextKey, () => void hydrateMentionNames())

const title = computed(() => (kind.value === 'finance' ? '资产消息' : '互动消息'))
const lead = computed(() =>
  kind.value === 'finance'
    ? '充值、购买、收益这些账目变动都在这里，点一行直接去钱包。'
    : '评论、回复和 @ 你 的消息按时间倒序，点开就是对应的帖子或动态。'
)
useHead(() => ({ title: `${title.value} · ViceTable` }))

const rows = computed(() =>
  items.value.map((item: StarInboxItem) => {
    const time = systemTimeParts(item.created)
    const tag = item.type === 'finance' ? '财务通知' : item.type === 'system' ? '系统通知' : ''
    return {
      item,
      time,
      name: systemSenderName(item),
      avatar: item.userJson?.avatar || '',
      tags: inboxUserTags(item),
      tag,
      html: inboxTextHtml(item, mentionNames.value),
      pics: inboxPics(item),
      refTitle: inboxRefTitle(item),
      target: inboxTarget(item)
    }
  })
)

onMounted(() => {
  if (!readDone.value) void markRead(true)
})

async function onMarkRead() {
  await markRead(false)
}

/** 正文里的 @ 本身是链接，点它时不要再触发整行跳转 */
function onTextClick(event: MouseEvent, target: string) {
  const node = event.target as HTMLElement | null
  if (node?.closest('a')) return
  void navigateTo(target)
}

function targetLabel(target: string): string {
  if (kind.value === 'finance') return '去钱包'
  return target.startsWith('/space/') ? '看原动态' : '看原帖'
}
</script>

<template>
  <main class="sib">
    <section class="sib-hero">
      <div class="container sib-hero__inner">
        <div class="sib-hero__copy">
          <p class="crumb">
            <NuxtLink to="/">首页</NuxtLink> / <NuxtLink to="/me">消息</NuxtLink> / {{ title }}
          </p>
          <h1>{{ title }}</h1>
          <p class="lead">{{ lead }}</p>
        </div>

        <aside class="sib-docket" aria-label="消息统计">
          <p class="sib-docket__num num">{{ items.length }}</p>
          <p class="sib-docket__k">条消息</p>
          <button class="pill pill--fill sib-docket__act nowrap" type="button" :disabled="marking || readDone" @click="onMarkRead">
            {{ marking ? '标记中…' : readDone ? '已全部已读' : '全部已读' }}
          </button>
        </aside>
      </div>
    </section>

    <section class="section sib-feed">
      <div class="container sib-feed__inner">
        <p v-if="note" class="sib-note" role="status">{{ note }}</p>

        <ol v-if="rows.length" class="sib-list">
          <li v-for="row in rows" :key="`${row.item.type}:${row.item.id}`" class="sib-row">
            <div class="sib-row__date">
              <span class="sib-row__day num">{{ row.time.month }}-{{ row.time.day }}</span>
              <span class="sib-row__clock num">{{ row.time.timeLabel }}</span>
            </div>

            <div class="sib-row__rail" aria-hidden="true">
              <span class="sib-row__avwrap">
                <img v-if="row.avatar" class="sib-row__av" :src="row.avatar" alt="" loading="lazy" />
                <span v-else class="sib-row__bell">{{ firstGlyph(row.name) }}</span>
                <UserVerifyBadge v-if="Number(row.item.userJson?.lvrz || 0) === 1" :verified-name="row.item.userJson?.lvrzName" />
              </span>
            </div>

            <div class="sib-row__body">
              <div class="sib-row__top">
                <span v-if="row.name" class="sib-row__name">{{ row.name }}</span>
                <span v-if="row.tag" class="sib-row__tag">{{ row.tag }}</span>
                <template v-for="t in row.tags" :key="t.text">
                  <UserVipBadge v-if="t.kind === 'vip' || t.kind === 'vip-gold'" />
                  <span v-else class="sib-row__tag" :class="`sib-row__tag--${t.kind}`">{{ t.text }}</span>
                </template>
              </div>

              <div
                v-if="row.target && row.html"
                class="sib-row__text sib-row__text--link"
                role="link"
                tabindex="0"
                @click="onTextClick($event, row.target)"
                @keydown.enter="navigateTo(row.target)"
              >
                <span v-html="row.html"></span>
              </div>
              <p v-else-if="row.html" class="sib-row__text" v-html="row.html"></p>

              <div v-if="row.pics.length" class="sib-row__pics">
                <img v-for="(pic, i) in row.pics" :key="i" :src="pic" alt="" loading="lazy" />
              </div>

              <p v-if="row.refTitle" class="sib-row__ref">{{ row.refTitle }}</p>

              <div class="sib-row__foot">
                <NuxtLink v-if="row.target" class="sib-row__go" :to="row.target">
                  {{ targetLabel(row.target) }}
                </NuxtLink>
                <span class="sib-row__stamp num">{{ row.time.full }}</span>
              </div>
            </div>
          </li>
        </ol>

        <div v-else-if="loading" class="sib-loading" aria-live="polite">正在取消息…</div>

        <div v-else-if="loaded" class="empty--panel sib-empty">
          <p>暂时没有消息</p>
          <NuxtLink class="pill pill--quiet nowrap" to="/">回首页看看</NuxtLink>
        </div>

        <div v-if="rows.length" class="sib-more">
          <button v-if="hasMore || loading" class="pill nowrap" type="button" :disabled="loading" @click="more">
            {{ loading ? '加载中' : '加载更多' }}
          </button>
          <p v-else class="sib-more__end">没有更多消息了</p>
        </div>
      </div>
    </section>
  </main>
</template>