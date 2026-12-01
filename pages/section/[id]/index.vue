<script setup lang="ts">
import { cutText, richToText } from '~/utils/richText'
import { formatNumber } from '~/utils/formatApp'
import { firstGlyph } from '~/utils/text'
import { shanghaiMinute } from '~/utils/time'
import { SECTION_ORDERS } from '~/composables/useSectionDetail'

/** 取数与动作都在 useSectionDetail 里，这里只排版 */
/* 圈子之间互跳时组件实例会被复用：按路径重建，否则 id 仍是上一个圈子 */
definePageMeta({ key: route => route.path })

const route = useRoute()
const secId = Number(route.params.id)
if (!Number.isFinite(secId) || secId <= 0) {
  throw createError({ statusCode: 404, statusMessage: '这个圈子不存在' })
}
const section = await useSectionDetail(secId)
const {
  id,
  tab,
  busy,
  note,
  info,
  posts,
  visiblePosts,
  total,
  topList,
  done,
  joined,
  signed,
  signinOpen,
  moderators,
  signinDays,
  backSrc,
  switchTab,
  loadMore,
  toggleFollow,
  doSignin
} = section

function onAvatarError(event: Event) {
  const img = event.target as HTMLImageElement
  img.style.display = 'none'
}

function lastActive(post: { replyTime?: number; created: number }) {
  const ts = Number(post.replyTime || post.created || 0)
  return ts ? shanghaiMinute(ts) : '—'
}

useHead(() => ({
  title: info.value ? info.value.name + ' · ViceTable' : '圈子 · ViceTable',
  meta: [{ name: 'description', content: richToText(info.value?.text || 'GTA6 社区圈子').slice(0, 120) }]
}))
</script>

<template>
  <main class="sec">
    <section class="sch">
      <img v-if="backSrc" class="sch__bg" :src="backSrc" :alt="info?.name || '圈子封面'" fetchpriority="high" />
      <div class="sch__scrim" />
      <div class="container">
        <div class="sch__inner">
          <PageCrumb
            class="sch__crumb"
            :items="[{ label: '首页', to: '/' }, { label: '圈子', to: '/sections' }, { label: info?.name || '圈子' }]"
          />

          <div class="sch__row">
            <span class="sch__face">
              <img v-if="info?.pic" :src="info.pic" :alt="info.name" />
              <template v-else>{{ firstGlyph(info?.name, '圈') }}</template>
            </span>
            <div class="sch__intro">
              <h1>{{ info?.name || '圈子' }}</h1>
              <p class="lead sch__lead">{{ cutText(info?.text, 110) || '这个圈子的帖子都在下面。' }}</p>
            </div>
            <div class="sch__act">
              <NuxtLink class="btn btn--primary nowrap" :to="`/compose?section=${id}`"><AppIcon name="plus" :size="16" />发主题</NuxtLink>
              <button v-if="!joined" class="pill nowrap" type="button" :disabled="busy" @click="toggleFollow"><AppIcon name="user" :size="15" />加入</button>
              <button v-else class="pill pill--quiet nowrap" type="button" :disabled="busy" @click="toggleFollow"><AppIcon name="check" :size="15" />已加入</button>
              <button v-if="signinOpen && !signed" class="pill nowrap" type="button" :disabled="busy" @click="doSignin"><AppIcon name="check" :size="15" />签到</button>
              <button v-else-if="signinOpen" class="pill pill--quiet nowrap" type="button" disabled>已签到</button>
            </div>
          </div>

          <div class="sch__foot">
            <p class="sch__nums">
              <span>主题 <b>{{ formatNumber(total) }}</b></span>
              <span>成员 <b>{{ formatNumber(Number(info?.followNum || 0)) }}</b></span>
              <span>签到 <b>{{ formatNumber(signinDays) }}</b></span>
            </p>
            <NuxtLink v-if="moderators.length" class="sch__mods" :to="`/section/${id}/moderators`">
              <span class="sch__avatars">
                <img
                  v-for="m in moderators.slice(0, 4)"
                  :key="'m' + m.uid"
                  v-show="m.userJson?.avatar"
                  :src="m.userJson?.avatar"
                  :alt="m.userJson?.name || '圈主'"
                />
              </span>
              <span>{{ moderators.length }} 位圈主</span>
            </NuxtLink>
            <p v-if="note" class="sch__note">{{ note }}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="sch-feed">
      <div class="container">
        <div class="sch-tabs">
          <div class="sch-tabs__list" role="tablist" aria-label="主题排序">
            <button
              v-for="(o, i) in SECTION_ORDERS"
              :key="o.key"
              type="button"
              class="sch-tabs__btn"
              :class="{ 'is-on': i === tab }"
              role="tab"
              :aria-selected="i === tab"
              :disabled="busy"
              @click="switchTab(i)"
            >
              {{ o.label }}
            </button>
          </div>
          <div class="sch-tabs__side">
            <span>{{ formatNumber(total) }} 个主题</span>
            <NuxtLink v-if="SECTION_ORDERS[tab].key === 'recommend'" class="sch-tabs__rank" :to="`/rank?period=week&section=${id}`">圈子榜单</NuxtLink>
          </div>
        </div>

        <div v-if="topList.length || visiblePosts.length" class="threads">
          <div class="threads__head" aria-hidden="true">
            <span>主题</span>
            <span>回复</span>
            <span>浏览</span>
            <span>最后活跃</span>
          </div>
          <div class="threads__body">
            <NuxtLink
              v-for="p in topList"
              :key="'t' + p.id"
              class="thread thread--pin"
              :to="`/post/${p.id}`"
            >
              <span class="thread__main">
                <span class="thread__avatar">
                  <span class="thread__ava-fallback">{{ firstGlyph(p.userJson?.name, 'U') }}</span>
                  <img v-if="p.userJson?.avatar" :src="p.userJson.avatar" :alt="p.userJson?.name || '作者'" @error="onAvatarError" />
                </span>
                <span class="thread__copy">
                  <span class="thread__title">
                    <span class="thread__tag">{{ Number(p.isTop) === 2 ? '全局置顶' : '置顶' }}</span>
                    {{ p.title }}
                  </span>
                  <span class="thread__meta">
                    <span class="thread__author">
                      {{ p.userJson?.name || '匿名' }}
                      <UserVerifyBadge
                        v-if="Number(p.userJson?.lvrz || p.lvrz || 0) === 1"
                        class="thread__verify"
                        :verified-name="p.userJson?.lvrzName"
                      />
                    </span>
                    <span>{{ lastActive(p) }}</span>
                  </span>
                </span>
              </span>
              <span class="thread__num thread__num--reply">{{ formatNumber(Number(p.commentsNum || 0)) }}</span>
              <span class="thread__num thread__num--views">{{ formatNumber(Number(p.views || 0)) }}</span>
              <span class="thread__last">{{ lastActive(p) }}</span>
            </NuxtLink>

            <NuxtLink
              v-for="p in visiblePosts"
              :key="'p' + p.id"
              class="thread"
              :to="`/post/${p.id}`"
            >
              <span class="thread__main">
                <span class="thread__avatar">
                  <span class="thread__ava-fallback">{{ firstGlyph(p.userJson?.name, 'U') }}</span>
                  <img v-if="p.userJson?.avatar" :src="p.userJson.avatar" :alt="p.userJson?.name || '作者'" @error="onAvatarError" />
                </span>
                <span class="thread__copy">
                  <span class="thread__title">{{ p.title }}</span>
                  <span class="thread__meta">
                    <span class="thread__author">
                      {{ p.userJson?.name || '匿名' }}
                      <UserVerifyBadge
                        v-if="Number(p.userJson?.lvrz || p.lvrz || 0) === 1"
                        class="thread__verify"
                        :verified-name="p.userJson?.lvrzName"
                      />
                    </span>
                    <span>{{ lastActive(p) }}</span>
                  </span>
                </span>
              </span>
              <span class="thread__num thread__num--reply">{{ formatNumber(Number(p.commentsNum || 0)) }}</span>
              <span class="thread__num thread__num--views">{{ formatNumber(Number(p.views || 0)) }}</span>
              <span class="thread__last">{{ lastActive(p) }}</span>
            </NuxtLink>
          </div>
        </div>
        <div v-else class="empty empty--panel">
          <p>这个圈子还没有主题。</p>
          <NuxtLink class="pill pill--fill" :to="`/compose?section=${id}`"><AppIcon name="plus" :size="15" />发第一帖</NuxtLink>
        </div>

        <div v-if="posts.length && !done" class="more-row">
          <button class="pill nowrap" type="button" :disabled="busy" @click="loadMore">{{ busy ? '正在加载中...' : '加载更多' }}</button>
        </div>

        <div class="sec-end">
          <div>
            <h2>没找到想聊的？</h2>
            <p>这个圈子的主题由成员一起写。开一帖，把问题、发现或者一句吐槽留在这里。</p>
          </div>
          <div class="sec-end__acts">
            <NuxtLink class="btn btn--primary" :to="`/compose?section=${id}`"><AppIcon name="plus" :size="16" />发主题</NuxtLink>
            <NuxtLink class="btn" to="/sections"><AppIcon name="grid" :size="16" />换个圈子</NuxtLink>
          </div>
        </div>
      </div>
    </section>
  </main>
</template>
