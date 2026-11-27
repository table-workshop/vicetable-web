<script setup lang="ts">
/**
 * 系统通知列表 —— App `pages/inbox/message.vue?type=system` 的网页版。
 * 只做这一页：列表 / 分页 / 已读 / 帖子跳转；审核管理类通知的页面还没做，行内标「待开放」。
 */
import { renderComment } from '~/utils/richText'
import {
  systemNoticeKind,
  systemNoticePostId,
  systemOperatorLabel,
  systemSenderName,
  systemTimeParts
} from '~/utils/systemInbox'
import type { StarInboxItem } from '~/types/starpro'

const route = useRoute()
const auth = useAuth()
if (!auth.logged) {
  await navigateTo('/login?from=' + encodeURIComponent(route.fullPath))
}

const inbox = await useSystemInbox()
const { items, total, loading, marking, loaded, hasMore, note, readDone, more, markRead } = inbox
await inbox.load()

useHead(() => ({ title: '系统通知 | ViceTable' }))

const displayTotal = computed(() => total.value || items.value.length)
const latest = computed(() => (items.value[0] ? systemTimeParts(items.value[0].created).full : ''))
const statusLine = computed(() => {
  if (loading.value && !items.value.length) return '正在取通知'
  return `共 ${displayTotal.value} 条`
})
const markLabel = computed(() => {
  if (marking.value) return '标记中…'
  if (readDone.value) return '已全部已读'
  return '全部已读'
})

function picsOf(item: StarInboxItem): string[] {
  return String(item.pic || '')
    .split('||')
    .map((url) => url.trim())
    .filter(Boolean)
}

function refTitleOf(item: StarInboxItem): string {
  return item.contenTitle || item.contentsInfo?.title || item.postTitle || ''
}

/** 富文本里把【帖子标题】留成可读的重点，不改变 App 的原文 */
function textHtmlOf(item: StarInboxItem): string {
  const html = renderComment(item.text || '')
  return html.replace(/【([^】]{1,100})】/g, '<span class="sib-quote">【$1】</span>')
}

const rows = computed(() =>
  items.value.map((item) => {
    const time = systemTimeParts(item.created)
    const kind = systemNoticeKind(item)
    const postId = systemNoticePostId(item)
    return {
      item,
      time,
      kind,
      postId,
      name: systemSenderName(item),
      operator: systemOperatorLabel(item),
      html: textHtmlOf(item),
      pics: picsOf(item),
      refTitle: refTitleOf(item)
    }
  })
)

async function onMarkRead() {
  await markRead(false)
}

onMounted(() => {
  if (!readDone.value) void markRead(true)
})
</script>

<template>
  <main class="sib">
    <section class="sib-hero">
      <div class="container sib-hero__inner">
        <div class="sib-hero__copy">
          <p class="crumb"><NuxtLink to="/">首页</NuxtLink> / <NuxtLink to="/me">消息</NuxtLink> / 系统通知</p>
          <h1>系统通知</h1>
          <p class="lead">站点和管理员发来的通知，按时间倒序。帖子相关的通知可以点开，审核提醒暂时只读。</p>
        </div>

        <aside class="sib-docket" aria-label="通知统计">
          <p class="sib-docket__num num">{{ displayTotal }}</p>
          <p class="sib-docket__k">条通知</p>
          <p v-if="latest" class="sib-docket__note num">最近一条 {{ latest }}</p>
          <button class="pill pill--fill sib-docket__act" type="button" :disabled="marking || readDone" @click="onMarkRead">
            {{ markLabel }}
          </button>
        </aside>
      </div>
    </section>

    <section class="section sib-feed">
      <div class="container sib-feed__inner">
        <div class="sib-bar">
          <h2 class="sib-bar__title">收件记录</h2>
          <p class="sib-bar__meta num">{{ statusLine }}</p>
        </div>

        <p v-if="note" class="sib-note" role="status">{{ note }}</p>

        <ol v-if="rows.length" class="sib-list">
          <li
            v-for="row in rows"
            :key="row.item.id"
            class="sib-row"
            :class="{ 'is-audit': row.kind === 'audit' }"
          >
            <div class="sib-row__date">
              <span class="sib-row__day num">{{ row.time.month }}-{{ row.time.day }}</span>
              <span class="sib-row__clock num">{{ row.time.timeLabel }}</span>
            </div>

            <div class="sib-row__rail" aria-hidden="true">
              <span class="sib-row__bell">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                  <path d="M10.3 21a2 2 0 0 0 3.4 0" />
                </svg>
              </span>
            </div>

            <div class="sib-row__body">
              <div class="sib-row__top">
                <span class="sib-row__name">{{ row.name || '系统消息' }}</span>
                <span class="sib-row__tag">系统通知</span>
                <span v-if="row.kind === 'audit'" class="sib-row__state">审核提醒 · 待开放</span>
              </div>

              <NuxtLink
                v-if="row.postId && row.item.text && row.item.text !== '[图片]'"
                class="sib-row__text sib-row__text--link"
                :to="`/post/${row.postId}`"
              >
                <span v-html="row.html"></span>
              </NuxtLink>
              <p
                v-else-if="row.item.text && row.item.text !== '[图片]'"
                class="sib-row__text"
                v-html="row.html"
              ></p>

              <div v-if="row.pics.length" class="sib-row__pics">
                <img v-for="(pic, i) in row.pics" :key="i" :src="pic" alt="" loading="lazy" />
              </div>

              <p v-if="row.refTitle" class="sib-row__ref">{{ row.refTitle }}</p>

              <div class="sib-row__foot">
                <span v-if="row.operator" class="sib-row__operator">{{ row.operator }}</span>
                <NuxtLink v-if="row.postId" class="sib-row__go" :to="`/post/${row.postId}`">查看帖子</NuxtLink>
                <span class="sib-row__stamp num">{{ row.time.full }}</span>
              </div>
            </div>
          </li>
        </ol>

        <div v-else-if="loading" class="sib-loading" aria-live="polite">正在取通知…</div>

        <div v-else-if="loaded" class="empty--panel sib-empty">
          <span class="sib-empty__bell" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
              <path d="M10.3 21a2 2 0 0 0 3.4 0" />
            </svg>
          </span>
          <p>暂时没有消息</p>
          <NuxtLink class="pill pill--quiet nowrap" to="/">回首页看看</NuxtLink>
        </div>

        <div v-if="rows.length" class="sib-more">
          <button v-if="hasMore || loading" class="pill nowrap" type="button" :disabled="loading" @click="more">
            <span v-if="loading">加载中</span>
            <span v-else>加载更多</span>
          </button>
          <p v-else class="sib-more__end">没有更多消息了</p>
        </div>
      </div>
    </section>
  </main>
</template>
