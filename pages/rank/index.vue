<script setup lang="ts">
import type { StarPost } from '~/types/starpro'
import { postImages } from '~/utils/postMedia'
import { heatOf, levelOf } from '~/utils/formatApp'
import { initialUpper } from '~/utils/text'
import { RANK_PERIODS } from '~/composables/useRankBoard'

useHead({ title: '精选作品榜 · ViceTable' })

/** 数据与状态都在 useRankBoard 里，这里负责榜单视图与信息层级。 */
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
  pickMode,
  toggleOfficial
} = board

const podium = computed(() => shown.value.slice(0, 3))
const rest = computed(() => shown.value.slice(3))
const activeCircle = computed(() => circles.value.find(c => Number(c.id) === Number(sectionId.value)) || null)
const currentPeriodLabel = computed(() => RANK_PERIODS.find(p => p.value === period.value)?.label || '周榜')
const nextUpdate = computed(() => schedule.value[2]?.v || '每周一 0:00')

const boardTitle = computed(() => mode.value === 'circle'
  ? `${activeCircle.value?.name || '圈子'}精选榜`
  : '全站精选榜')
const boardLead = computed(() => mode.value === 'circle'
  ? '只看这个圈子的精选作品，热度与全站榜分开计算。'
  : '全站范围内按精选状态与互动热度排序，每周重排一次。')

const emptyTitle = computed(() => {
  if (!ready.value) return '榜单正在统计'
  return mode.value === 'circle' ? '这个圈子还没有作品入榜' : '本期还没有作品入榜'
})
const emptyLead = computed(() => {
  if (!ready.value) return waitLine.value || '统计完成后会自动更新，稍后再来看看。'
  if (mode.value === 'circle') return '等圈子里出现新的精选作品后，这里会自动更新。'
  return '精选作品还在路上。先去圈子看看，或者发布一篇有内容的主题。'
})

const cover = (p: StarPost) => postImages(p)[0] || p.videoPoster || ''
const titleOf = (p: StarPost) => p.title || '无标题'
const author = (p: StarPost) => p.userJson?.screenName || p.userJson?.name || '用户'
const authorAvatar = (p: StarPost) => p.userJson?.avatar || ''
const authorInitial = (p: StarPost) => initialUpper(author(p), '用')
const authorLevel = (p: StarPost) => levelOf(Number(p.userJson?.experience || 0))
const authorVip = (p: StarPost) => Number(p.userJson?.isvip || 0) > 0
const authorVerified = (p: StarPost) => Number(p.userJson?.lvrz || 0) === 1
const authorVerifiedName = (p: StarPost) => p.userJson?.lvrzName || ''
const padRank = (n: number) => String(n).padStart(2, '0')

function retry() {
  void fetchRank(true)
}
</script>

<template>
  <main class="lb-page">
    <RankHero
      active="posts"
      eyebrow="FEATURED RANK · 每周重排"
      title="精选作品榜"
      lead="把每一周最值得看的作品排在一起。综合精选状态、点赞、评论与收藏计算热度。"
      :period="metaLine || '本期待统计'"
    >
      <template #meta>
        <span class="lb-hero__note">
          <AppIcon name="flame" :size="14" />
          精选与互动综合热度
        </span>
      </template>

      <template #facts>
        <div class="lb-fact">
          <span class="lb-fact__icon"><AppIcon name="clock" :size="17" /></span>
          <span class="lb-fact__text">
            <small>本期</small>
            <b>{{ metaLine || '等待统计' }}</b>
            <em>{{ currentPeriodLabel }}</em>
          </span>
        </div>
        <div class="lb-fact">
          <span class="lb-fact__icon"><AppIcon name="trophy" :size="17" /></span>
          <span class="lb-fact__text">
            <small>在榜作品</small>
            <b class="num">{{ shown.length }}</b>
            <em>{{ filterOfficial ? '已过滤官方账号' : '前 20 名' }}</em>
          </span>
        </div>
        <div class="lb-fact">
          <span class="lb-fact__icon"><AppIcon name="compass" :size="17" /></span>
          <span class="lb-fact__text">
            <small>下次更新</small>
            <b class="num">{{ nextUpdate }}</b>
            <em>{{ computedLine || '北京时间 00:00' }}</em>
          </span>
        </div>
      </template>
    </RankHero>

    <div class="container lb-layout">
      <section class="lb-main">
        <section class="lb-board" aria-label="精选作品排行">
          <header class="lb-board__head">
            <div class="lb-board__copy">
              <p class="lb-kicker">{{ mode === 'circle' ? 'CIRCLE RANK' : 'GLOBAL RANK' }}</p>
              <h2>{{ boardTitle }}</h2>
              <p>{{ boardLead }}</p>
            </div>
            <div class="lb-board__tools">
              <button
                class="lb-chip"
                :class="{ 'is-on': filterOfficial }"
                type="button"
                :aria-pressed="filterOfficial"
                :disabled="loading"
                @click="toggleOfficial"
              >
                <AppIcon name="filter" :size="14" />
                <span>过滤官方</span>
              </button>
              <button class="lb-iconbtn" type="button" aria-label="榜单计算规则" @click="tipOpen = true">
                <AppIcon name="info" :size="18" />
              </button>
            </div>
          </header>

          <div class="lb-toolbar">
            <div v-if="!lockedSection" class="lb-mode" role="tablist" aria-label="榜单范围">
              <button
                class="lb-mode__btn"
                :class="{ 'is-on': mode === 'global' }"
                type="button"
                role="tab"
                :aria-selected="mode === 'global'"
                @click="pickMode('global')"
              >
                全站榜
              </button>
              <button
                class="lb-mode__btn"
                :class="{ 'is-on': mode === 'circle' }"
                type="button"
                role="tab"
                :aria-selected="mode === 'circle'"
                @click="pickMode('circle')"
              >
                圈子榜
              </button>
            </div>
            <div class="lb-periods" role="tablist" aria-label="榜单周期">
              <button
                v-for="p in RANK_PERIODS"
                :key="p.value"
                class="lb-periods__btn"
                :class="{ 'is-on': period === p.value }"
                type="button"
                role="tab"
                :aria-selected="period === p.value"
                @click="pickPeriod(p.value)"
              >
                {{ p.label }}
              </button>
            </div>
          </div>

          <div v-if="mode === 'circle'" class="lb-subbar">
            <span class="lb-subbar__label">圈子</span>
            <div class="lb-chips">
              <button
                v-for="c in circles"
                :key="'circle' + c.id"
                class="lb-chip lb-chip--soft"
                :class="{ 'is-on': sectionId === c.id }"
                type="button"
                @click="pickCircle(c.id)"
              >
                {{ c.name }}
              </button>
            </div>
            <NuxtLink v-if="sectionId" class="lb-textlink" :to="`/section/${sectionId}`">
              回到圈子
              <AppIcon name="chevron" :size="13" />
            </NuxtLink>
          </div>

          <p v-if="waitLine && shown.length" class="lb-notice">
            <AppIcon name="clock" :size="15" />
            {{ waitLine }}
          </p>

          <div v-if="loading && !shown.length" class="lb-skeleton" aria-hidden="true">
            <div class="lb-skeleton__podium">
              <span v-for="i in 3" :key="'sp' + i" class="lb-skeleton__card" />
            </div>
            <span v-for="i in 4" :key="'sr' + i" class="lb-skeleton__row" />
          </div>

          <template v-else-if="shown.length">
            <ol
              class="lb-podium"
              :class="{ 'is-one': podium.length === 1, 'is-two': podium.length === 2 }"
            >
              <li v-for="(p, i) in podium" :key="'top' + p.id" class="lb-podium__item">
                <NuxtLink
                  class="lb-champ"
                  :class="[`lb-champ--p${i + 1}`, { 'is-plain': !cover(p) }]"
                  :to="`/post/${p.id}`"
                  :data-rank="padRank(rankNoOf(p, i))"
                >
                  <span
                    v-if="cover(p)"
                    class="lb-champ__bg"
                    :style="{ backgroundImage: `url(${cover(p)})` }"
                    aria-hidden="true"
                  />
                  <span class="lb-champ__shade" aria-hidden="true" />

                  <span class="lb-champ__top">
                    <span class="lb-medal">
                      <AppIcon name="crown" :size="14" />
                      TOP {{ padRank(rankNoOf(p, i)) }}
                    </span>
                    <span class="lb-champ__heat">
                      <AppIcon name="flame" :size="14" />
                      {{ heatOf(p.heatScore) }}
                    </span>
                  </span>

                  <span class="lb-champ__body">
                    <span v-if="p.sectionJson?.name" class="lb-champ__section">{{ p.sectionJson.name }}</span>
                    <span class="lb-champ__title">{{ titleOf(p) }}</span>
                    <span class="lb-champ__author">
                      <span class="lb-champ__ava">
                        <img v-if="authorAvatar(p)" :src="authorAvatar(p)" :alt="author(p)" loading="lazy" />
                        <span v-else>{{ authorInitial(p) }}</span>
                        <UserVerifyBadge v-if="authorVerified(p)" :verified-name="authorVerifiedName(p)" />
                      </span>
                      <span class="lb-champ__name">{{ author(p) }}</span>
                      <UserBadges :level="authorLevel(p)" :vip="authorVip(p)" />
                    </span>
                  </span>
                </NuxtLink>
              </li>
            </ol>

            <ol v-if="rest.length" class="lb-rows">
              <li v-for="(p, i) in rest" :key="'row' + p.id" class="lb-rows__item">
                <NuxtLink class="lb-row" :to="`/post/${p.id}`">
                  <span class="lb-row__rank num">{{ rankNoOf(p, i + podium.length) }}</span>
                  <span class="lb-row__shot">
                    <img v-if="cover(p)" :src="cover(p)" :alt="titleOf(p)" loading="lazy" />
                    <AppIcon v-else name="image" :size="18" />
                  </span>
                  <span class="lb-row__body">
                    <span class="lb-row__title">{{ titleOf(p) }}</span>
                    <span class="lb-row__meta">
                      <span>{{ author(p) }}</span>
                      <template v-if="p.sectionJson?.name">
                        <span class="lb-row__dot">·</span>
                        <span>{{ p.sectionJson.name }}</span>
                      </template>
                      <template v-if="p.views">
                        <span class="lb-row__dot">·</span>
                        <span>{{ p.views }} 浏览</span>
                      </template>
                    </span>
                  </span>
                  <span class="lb-row__score">
                    <b class="num">{{ heatOf(p.heatScore) }}</b>
                    <small>热度</small>
                  </span>
                  <AppIcon class="lb-row__go" name="chevron" :size="15" />
                </NuxtLink>
              </li>
            </ol>

            <footer class="lb-board__foot">
              <span>已展示 {{ shown.length }} 件作品</span>
              <button v-if="more && !loading" class="lb-textbtn" type="button" @click="fetchRank(false)">
                加载更多
                <AppIcon name="down" :size="14" />
              </button>
              <NuxtLink v-else-if="!more" class="lb-textlink" to="/compose">
                想上榜？去发帖
                <AppIcon name="chevron" :size="13" />
              </NuxtLink>
            </footer>
          </template>

          <div v-else-if="note" class="lb-empty lb-empty--error">
            <span class="lb-empty__icon lb-empty__icon--muted"><AppIcon name="lock" :size="30" /></span>
            <p class="lb-kicker">UNAVAILABLE</p>
            <h3>榜单没取回来</h3>
            <p class="lb-empty__lead">{{ note }}</p>
            <button class="lb-btn lb-btn--ghost" type="button" @click="retry">重新加载</button>
          </div>

          <div v-else class="lb-empty">
            <span class="lb-empty__icon"><AppIcon name="trophy" :size="34" /></span>
            <p class="lb-kicker">NO ENTRIES YET</p>
            <h3>{{ emptyTitle }}</h3>
            <p class="lb-empty__lead">{{ emptyLead }}</p>
            <div class="lb-empty__acts">
              <NuxtLink class="lb-btn lb-btn--primary" to="/sections">去圈子看看</NuxtLink>
              <NuxtLink class="lb-btn lb-btn--ghost" to="/rank/users">看看用户榜</NuxtLink>
            </div>
          </div>
        </section>
      </section>

      <aside class="lb-rail" aria-label="榜单说明">
        <section class="lb-card">
          <header class="lb-card__head">
            <span class="lb-card__icon"><AppIcon name="clock" :size="17" /></span>
            <h3>榜单节奏</h3>
          </header>
          <dl class="lb-mini-list">
            <div v-for="row in schedule" :key="'schedule' + row.k" class="lb-mini-list__row">
              <dt>{{ row.k }}</dt>
              <dd class="num">{{ row.v }}</dd>
            </div>
          </dl>
          <button class="lb-textbtn lb-card__footlink" type="button" @click="tipOpen = true">
            榜单怎么算
            <AppIcon name="chevron" :size="13" />
          </button>
        </section>

        <section class="lb-card">
          <header class="lb-card__head">
            <span class="lb-card__icon"><AppIcon name="grid" :size="17" /></span>
            <h3>圈子榜</h3>
          </header>
          <p class="lb-card__lead">每个圈子单独计算精选热度，互不挤占名额。</p>
          <div class="lb-rail-list">
            <button
              v-for="c in circles"
              :key="'rail' + c.id"
              class="lb-rail-link"
              :class="{ 'is-on': mode === 'circle' && sectionId === c.id }"
              type="button"
              @click="pickCircle(c.id)"
            >
              <span>{{ c.name }}</span>
              <AppIcon name="chevron" :size="14" />
            </button>
          </div>
        </section>

        <section class="lb-card lb-card--cta">
          <p class="lb-kicker">GET FEATURED</p>
          <h3>想把作品放上来？</h3>
          <p class="lb-card__lead">发布有内容、有讨论度的主题。被选入精选后，就会参与下一期热度统计。</p>
          <NuxtLink class="lb-btn lb-btn--primary" to="/compose">
            <AppIcon name="plus" :size="15" />
            发布主题
          </NuxtLink>
        </section>
      </aside>
    </div>

    <div v-if="tipOpen" class="modal" role="dialog" aria-modal="true" aria-label="精选作品榜怎么算" @click.self="tipOpen = false">
      <div class="modal__card lb-modal">
        <p class="lb-kicker">HOW IT WORKS</p>
        <h2 class="modal__title">精选作品榜怎么算</h2>
        <ul class="modal__list">
          <li v-for="(line, i) in tipLines" :key="'tip' + i">{{ line }}</li>
        </ul>
        <button class="lb-btn lb-btn--primary" type="button" @click="tipOpen = false">知道了</button>
      </div>
    </div>
  </main>
</template>
