<script setup lang="ts">
import { USER_RANK_TABS } from '~/composables/useUserRank'
import { levelOf } from '~/utils/formatApp'

/** 数据与状态在 useUserRank，这里只排版（同 /rank 与 useRankBoard 的分工） */
const rank = await useUserRank()
const {
  tabKey,
  period,
  periodLabel,
  periodOptions,
  orderCur,
  isSnapshot,
  rows,
  metaLine,
  waitLine,
  readyText,
  emptyText,
  tipOpen,
  tipTitle,
  tipLines,
  loading,
  note,
  more,
  loadMore,
  pickTab,
  pickPeriod,
  rankNoOf,
  displayName,
  initialOf,
  isVip,
  subTextOf,
  scoreMainOf,
  scoreSubOf
} = rank

useHead({ title: '排行榜 · ViceTable' })
</script>

<template>
  <main>
    <section class="rank">
      <div class="container rank__inner">
        <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '圈子', to: '/sections' }, { label: '榜单', to: '/rank' }, { label: '用户榜' }]" />
        <p v-if="metaLine" class="rank__period">{{ metaLine }}</p>
        <h1>排行榜</h1>
        <p class="lead rank__lead">
          按推荐、活跃、创作、评论、粉丝、资产与封神排站内用户，点一行去 Ta 的主页。
          <template v-if="readyText">{{ readyText }}。</template>
        </p>

        <div class="rank__acts">
          <button v-if="isSnapshot" class="pill pill--quiet nowrap" type="button" @click="tipOpen = true">
            榜怎么算
          </button>
          <NuxtLink class="pill pill--quiet nowrap" to="/rank">精选作品榜</NuxtLink>
        </div>
      </div>
    </section>

    <section class="section section--feed ur-feed" aria-label="用户排行">
      <div class="container">
        <div class="rank-bar">
          <div class="rank-bar__tabs" role="tablist" aria-label="榜单类型">
            <button
              v-for="t in USER_RANK_TABS"
              :key="t.key"
              class="rank-bar__btn"
              :class="{ 'is-on': t.key === tabKey }"
              type="button"
              role="tab"
              :aria-selected="t.key === tabKey"
              @click="pickTab(t.key)"
            >
              {{ t.name }}
            </button>
          </div>
        </div>

        <div v-if="orderCur === 'active'" class="ur-periods" role="group" aria-label="活跃榜周期">
          <button
            v-for="p in periodOptions"
            :key="p.value"
            class="tag-chip"
            :class="{ 'is-on': p.value === period }"
            type="button"
            @click="pickPeriod(p.value)"
          >
            {{ p.label }}
          </button>
        </div>

        <p v-if="waitLine && rows.length" class="rank-wait">{{ waitLine }}</p>

        <ol v-if="rows.length" class="ur-rows">
          <li v-for="(user, i) in rows" :key="user.uid || i" class="ur-item">
            <NuxtLink class="ur-row" :to="`/user/${user.uid}?from=rank-users`">
              <span class="ur-no num" :class="rankNoOf(user, i) <= 3 ? 'ur-no--top' : ''">
                {{ rankNoOf(user, i) }}
              </span>
              <span class="ur-face">
                <span class="ur-face__img">
                  <img v-if="user.avatar" :src="user.avatar" :alt="displayName(user) + '的头像'" loading="lazy" />
                  <span v-else class="ur-face__initial">{{ initialOf(user) }}</span>
                </span>
                <UserVerifyBadge v-if="Number(user.lvrz || 0) === 1" :verified-name="user.lvrzName" />
              </span>
              <span class="ur-body">
                <span class="ur-nameline">
                  <span class="ur-name" :class="{ 'ur-name--vip': isVip(user) }">{{ displayName(user) }}</span>
                  <UserBadges :level="levelOf(user.experience)" :vip="isVip(user)" />
                </span>
                <span class="ur-sub">{{ subTextOf(user) }}</span>
              </span>
              <span class="ur-score">
                <span class="ur-score__main num">{{ scoreMainOf(user) }}</span>
                <span v-if="orderCur === 'recommend' || orderCur === 'active'" class="ur-score__unit">
                  {{ orderCur === 'active' ? '活跃值' : '热度' }}
                </span>
                <span v-if="scoreSubOf(user)" class="ur-score__sub">{{ scoreSubOf(user) }}</span>
              </span>
            </NuxtLink>
          </li>
        </ol>

        <div v-else-if="!loading && !note" class="empty--panel">
          <p>{{ emptyText }}</p>
          <NuxtLink class="pill pill--quiet nowrap" to="/">先去首页看看</NuxtLink>
        </div>

        <p v-if="loading" class="rank-loading">正在取榜…</p>
        <p v-else-if="note" class="rank-loading">{{ note }}</p>
        <p v-if="rows.length && more && !loading" class="more-row">
          <button class="pill" type="button" @click="loadMore">加载更多</button>
        </p>
      </div>
    </section>

    <div v-if="tipOpen" class="modal" role="dialog" aria-modal="true" :aria-label="tipTitle || '榜单说明'">
      <div class="modal__card">
        <h2 class="modal__title">{{ tipTitle || '榜单说明' }}</h2>
        <ul class="modal__list">
          <li v-for="(line, i) in tipLines" :key="'t' + i">{{ line }}</li>
        </ul>
        <p v-if="periodLabel && orderCur === 'active'" class="ur-tip-period">当前周期：{{ periodLabel }}</p>
        <button class="pill pill--fill nowrap" type="button" @click="tipOpen = false">知道了</button>
      </div>
    </div>
  </main>
</template>