<script setup lang="ts">
import type { StarPost } from '~/types/starpro'
import { postImages } from '~/utils/postMedia'
import { heatOf } from '~/utils/formatApp'
import { RANK_PERIODS } from '~/composables/useRankBoard'

useHead({ title: '精选排行榜 · ViceTable' })

/** 数据与状态都在 useRankBoard 里，这里只排版 */
const board = await useRankBoard()
const {
  mode,
  period,
  sectionId,
  lockedSection,
  filterOfficial,
  tipOpen,
  loading,
  note,
  more,
  circles,
  shown,
  ready,
  metaLine,
  waitLine,
  computedLine,
  tipLines,
  schedule,
  rankNoOf,
  fetchRank,
  pickPeriod,
  pickCircle,
  toggleOfficial
} = board

const cover = (p: StarPost) => postImages(p)[0] || p.videoPoster || ''
const author = (p: StarPost) => p.userJson?.screenName || p.userJson?.name || '用户'
</script>

<template>
  <main>
    <section class="rank">
      <div class="container rank__inner">
        <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '圈子', to: '/sections' }, { label: '榜单' }]" />
        <p v-if="metaLine" class="rank__period">{{ metaLine }}</p>
        <h1>精选排行榜</h1>
        <p class="lead rank__lead">
          按精选与互动算出来的热度，每周重排一次。<template v-if="computedLine">{{ computedLine }}。</template>
        </p>

        <div class="rank__acts">
          <button class="pill pill--quiet nowrap" type="button" @click="tipOpen = true">榜怎么算</button>
          <button
            class="pill nowrap"
            :class="filterOfficial ? 'pill--fill' : 'pill--quiet'"
            type="button"
            @click="toggleOfficial"
          >
            过滤官方
          </button>
          <NuxtLink class="pill pill--quiet nowrap" to="/rank/users">用户排行榜</NuxtLink>
          <NuxtLink v-if="mode === 'circle' && sectionId" class="pill pill--quiet nowrap" :to="`/section/${sectionId}`">
            回到圈子
          </NuxtLink>
        </div>
      </div>
    </section>

    <section class="section rank-sched" aria-label="榜单节奏">
      <div class="container">
        <h2 class="rank-sched__h">榜单什么时候换</h2>
        <dl class="stat-strip">
          <div v-for="row in schedule" :key="row.k" class="stat-strip__cell">
            <dt class="stat-strip__k">{{ row.k }}</dt>
            <dd class="stat-strip__v num">{{ row.v }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <section class="section section--feed rank-feed">
      <div class="container">
        <div class="rank-bar">
          <div class="rank-bar__tabs">
            <button
              v-for="p in RANK_PERIODS"
              :key="p.value"
              class="rank-bar__btn"
              :class="mode === 'global' && period === p.value ? 'is-on' : ''"
              type="button"
              @click="pickPeriod(p.value)"
            >
              {{ p.label }}
            </button>
            <button
              v-if="!lockedSection"
              class="rank-bar__btn"
              :class="mode === 'circle' ? 'is-on' : ''"
              type="button"
              @click="circles.length && pickCircle(sectionId || circles[0].id)"
            >
              圈子榜
            </button>
          </div>
          <div v-if="mode === 'circle'" class="rank-bar__picks">
            <NuxtLink
              v-for="c in circles"
              :key="'c' + c.id"
              class="tag-chip"
              :class="sectionId === c.id ? 'is-on' : ''"
              :to="`/rank?period=${period}&section=${c.id}`"
            >
              {{ c.name }}
            </NuxtLink>
          </div>
        </div>

        <p v-if="waitLine" class="rank-wait">{{ waitLine }}</p>

        <div v-if="shown.length" class="rank-rows">
          <NuxtLink v-for="(p, i) in shown" :key="'rr' + p.id" class="rr" :to="`/post/${p.id}`">
            <span class="rr__no num" :class="rankNoOf(p, i) <= 3 ? 'rr__no--top' : ''">{{ rankNoOf(p, i) }}</span>
            <span v-if="cover(p)" class="rr__shot">
              <img :src="cover(p)" :alt="p.title" loading="lazy" />
            </span>
            <span class="rr__body">
              <span class="rr__title">{{ p.title || '无标题' }}</span>
              <span class="rr__meta">
                <span>{{ author(p) }}</span>
                <template v-if="p.sectionJson?.name">
                  <span class="rr__dot">·</span>
                  <span>{{ p.sectionJson.name }}</span>
                </template>
              </span>
            </span>
            <span class="rr__heat num">
              {{ heatOf(p.heatScore) }}
              <span class="rr__fire">▲</span>
            </span>
          </NuxtLink>
        </div>

        <div v-else-if="!loading && !note" class="empty--panel">
          <p>{{ ready ? '暂无榜单数据。' : waitLine || '榜单统计中，请稍后再来。' }}</p>
          <NuxtLink class="pill pill--quiet nowrap" to="/">先去首页看看</NuxtLink>
        </div>

        <p v-if="loading" class="rank-loading">正在取榜…</p>
        <p v-else-if="note" class="rank-loading">{{ note }}</p>
        <p v-if="shown.length && more && !loading" class="more-row">
          <button class="pill" type="button" @click="fetchRank(false)">加载更多</button>
        </p>
      </div>
    </section>

    <section v-if="circles.length" class="section rank-circles" aria-label="圈子榜">
      <div class="container">
        <h2 class="rank-circles__h">换一个圈子看榜</h2>
        <p class="rank-circles__lead">每个圈子按自己的精选作品算热度，点一下切过去。</p>
        <dl class="stat-strip rank-circles__facts">
          <div class="stat-strip__cell">
            <dt class="stat-strip__k">可切换圈子</dt>
            <dd class="stat-strip__v num">{{ circles.length }}</dd>
          </div>
          <div class="stat-strip__cell">
            <dt class="stat-strip__k">本期</dt>
            <dd class="stat-strip__v">{{ schedule[0].v }}</dd>
          </div>
          <div class="stat-strip__cell">
            <dt class="stat-strip__k">下次更新</dt>
            <dd class="stat-strip__v num">{{ schedule[2].v }}</dd>
          </div>
        </dl>
        <div class="rank-bar__picks">
          <NuxtLink
            v-for="c in circles"
            :key="'rc' + c.id"
            class="tag-chip"
            :class="mode === 'circle' && sectionId === c.id ? 'is-on' : ''"
            :to="`/rank?period=${period}&section=${c.id}`"
          >
            {{ c.name }}
          </NuxtLink>
        </div>
      </div>
    </section>

    <div v-if="tipOpen" class="modal" role="dialog" aria-modal="true" aria-label="榜怎么算">
      <div class="modal__card">
        <h2 class="modal__title">精选排行榜</h2>
        <ul class="modal__list">
          <li v-for="(line, i) in tipLines" :key="'t' + i">{{ line }}</li>
        </ul>
        <button class="pill pill--fill nowrap" type="button" @click="tipOpen = false">知道了</button>
      </div>
    </div>
  </main>
</template>