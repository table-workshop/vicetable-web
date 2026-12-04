<script setup lang="ts">
import { USER_RANK_TABS } from '~/composables/useUserRank'
import { levelOf } from '~/utils/formatApp'

useHead({ title: '社区用户榜 · ViceTable' })

/** 数据与状态在 useUserRank；这层负责用户榜的领奖台、排行行与说明栏。 */
const rank = await useUserRank()
const {
  tabKey,
  period,
  periodLabel,
  periodOptions,
  currentTab,
  orderCur,
  isSnapshot,
  rows,
  metaLine,
  waitLine,
  readyText,
  tipOpen,
  tipTitle,
  tipLines,
  loading,
  note,
  more,
  loadMore,
  pickTab,
  pickPeriod,
  fetchRank,
  rankNoOf,
  displayName,
  initialOf,
  isVip,
  subTextOf,
  scoreMainOf,
  scoreSubOf
} = rank

const podium = computed(() => rows.value.slice(0, 3))
const rest = computed(() => rows.value.slice(3))
const scoreUnit = computed(() => {
  if (orderCur.value === 'recommend') return '热度'
  if (orderCur.value === 'active') return '活跃值'
  return ''
})
const updatedAt = computed(() => (isSnapshot.value ? readyText.value.replace(/^更新于\s*/, '') || '每日 00:00' : '实时'))
const heroPeriod = computed(() => metaLine.value || (orderCur.value === 'active' ? periodLabel.value : '实时统计'))
const boardTitle = computed(() => `${currentTab.value.name}榜`)
const boardLead = computed(() => currentTab.value.desc)
const rankNote = computed(() => {
  if (isSnapshot.value) return '每日 00:00 更新，统计至昨日 23:59:59；封禁用户不参与排名。'
  return orderCur.value === 'bantime'
    ? '仅展示近期封禁记录，解封后会自动移出。'
    : '按当前账户的实时数据排序，封禁用户不参与排名。'
})
const emptyTitle = computed(() => {
  if (note.value) return '这个榜单项暂时不可见'
  if (isSnapshot.value && waitLine.value) return '榜单正在统计'
  return '这个榜单项还没有人上榜'
})
const emptyLead = computed(() => {
  if (note.value) return note.value
  if (isSnapshot.value && waitLine.value) return waitLine.value
  return `按「${currentTab.value.name}」统计的数据还没有产生，先去社区里转转。`
})
const padRank = (n: number) => String(n).padStart(2, '0')

function hideAvatar(event: Event) {
  const img = event.target as HTMLImageElement
  img.style.display = 'none'
}

function retry() {
  void fetchRank(true)
}
</script>

<template>
  <main class="lb-page">
    <RankHero
      active="users"
      eyebrow="COMMUNITY RANK · 每日更新"
      title="社区用户榜"
      lead="推荐、活跃、创作、评论、粉丝、资产与封神，七个维度看社区里的每一张面孔。"
      :period="heroPeriod"
    >
      <template #meta>
        <span class="lb-hero__note">
          <AppIcon name="user" :size="14" />
          {{ currentTab.name }}榜 · {{ isSnapshot ? periodLabel : '实时数据' }}
        </span>
      </template>

      <template #facts>
        <div class="lb-fact">
          <span class="lb-fact__icon"><AppIcon name="trophy" :size="17" /></span>
          <span class="lb-fact__text">
            <small>当前榜单</small>
            <b>{{ currentTab.name }}榜</b>
            <em>{{ isSnapshot ? periodLabel : '实时数据' }}</em>
          </span>
        </div>
        <div class="lb-fact">
          <span class="lb-fact__icon"><AppIcon name="user" :size="17" /></span>
          <span class="lb-fact__text">
            <small>在榜用户</small>
            <b class="num">{{ rows.length }}</b>
            <em>{{ more ? '持续加载中' : '本期全部' }}</em>
          </span>
        </div>
        <div class="lb-fact">
          <span class="lb-fact__icon"><AppIcon name="clock" :size="17" /></span>
          <span class="lb-fact__text">
            <small>最近更新</small>
            <b class="num">{{ updatedAt }}</b>
            <em>{{ isSnapshot ? '北京时间' : '按当前账户统计' }}</em>
          </span>
        </div>
      </template>
    </RankHero>

    <div class="container lb-layout">
      <section class="lb-main">
        <section class="lb-board" aria-label="用户排行榜">
          <header class="lb-board__head">
            <div class="lb-board__copy">
              <p class="lb-kicker">COMMUNITY RANK</p>
              <h2>{{ boardTitle }}</h2>
              <p>{{ boardLead }}</p>
            </div>
            <div class="lb-board__tools">
              <button v-if="isSnapshot" class="lb-chip" type="button" @click="tipOpen = true">
                <AppIcon name="info" :size="14" />
                <span>榜怎么算</span>
              </button>
            </div>
          </header>

          <div class="lb-toolbar lb-toolbar--tabs">
            <div class="lb-tabs lb-tabs--scroll" role="tablist" aria-label="用户榜单类型">
              <button
                v-for="t in USER_RANK_TABS"
                :key="t.key"
                class="lb-tabs__btn"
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

          <div v-if="orderCur === 'active'" class="lb-subbar">
            <span class="lb-subbar__label">统计周期</span>
            <div class="lb-chips">
              <button
                v-for="p in periodOptions"
                :key="p.value"
                class="lb-chip lb-chip--soft"
                :class="{ 'is-on': p.value === period }"
                type="button"
                @click="pickPeriod(p.value)"
              >
                {{ p.label }}
              </button>
            </div>
          </div>

          <p v-if="waitLine && rows.length" class="lb-notice">
            <AppIcon name="clock" :size="15" />
            {{ waitLine }}
          </p>

          <div v-if="loading && !rows.length" class="lb-skeleton" aria-hidden="true">
            <div class="lb-skeleton__podium">
              <span v-for="i in 3" :key="'usp' + i" class="lb-skeleton__card" />
            </div>
            <span v-for="i in 4" :key="'usr' + i" class="lb-skeleton__row" />
          </div>

          <template v-else-if="rows.length">
            <ol
              class="lb-podium lb-podium--users"
              :class="{ 'is-one': podium.length === 1, 'is-two': podium.length === 2 }"
            >
              <li v-for="(user, i) in podium" :key="'utop' + (user.uid || i)" class="lb-podium__item">
                <NuxtLink
                  class="lb-user"
                  :class="`lb-user--p${i + 1}`"
                  :to="`/user/${user.uid}?from=rank-users`"
                >
                  <span class="lb-user__top">
                    <span class="lb-user__rank num">#{{ padRank(rankNoOf(user, i)) }}</span>
                    <span class="lb-user__medal">
                      <AppIcon name="crown" :size="15" />
                      TOP {{ padRank(rankNoOf(user, i)) }}
                    </span>
                  </span>

                  <span class="lb-user__face">
                    <span class="lb-user__initial">{{ initialOf(user) }}</span>
                    <img
                      v-if="user.avatar"
                      :src="user.avatar"
                      :alt="displayName(user)"
                      loading="eager"
                      decoding="async"
                      @error="hideAvatar"
                    />
                    <UserVerifyBadge v-if="Number(user.lvrz || 0) === 1" :verified-name="user.lvrzName" />
                  </span>

                  <span class="lb-user__name" :class="{ 'is-vip': isVip(user) }">{{ displayName(user) }}</span>
                  <span class="lb-user__badges">
                    <UserBadges :level="levelOf(user.experience)" :vip="isVip(user)" />
                  </span>
                  <span v-if="subTextOf(user)" class="lb-user__intro">{{ subTextOf(user) }}</span>
                  <span v-else class="lb-user__intro lb-user__intro--empty">这位用户还没有留下简介</span>

                  <span class="lb-user__score">
                    <b class="num">{{ scoreMainOf(user) }}</b>
                    <small v-if="scoreUnit">{{ scoreUnit }}</small>
                    <em v-if="scoreSubOf(user)">{{ scoreSubOf(user) }}</em>
                  </span>
                </NuxtLink>
              </li>
            </ol>

            <ol v-if="rest.length" class="lb-rows lb-rows--users">
              <li v-for="(user, i) in rest" :key="'urow' + (user.uid || i)" class="lb-rows__item">
                <NuxtLink class="lb-user-row" :to="`/user/${user.uid}?from=rank-users`">
                  <span class="lb-user-row__rank num">{{ rankNoOf(user, i + podium.length) }}</span>
                  <span class="lb-user-row__face">
                    <span>{{ initialOf(user) }}</span>
                    <img
                      v-if="user.avatar"
                      :src="user.avatar"
                      :alt="displayName(user)"
                      loading="lazy"
                      decoding="async"
                      @error="hideAvatar"
                    />
                    <UserVerifyBadge v-if="Number(user.lvrz || 0) === 1" :verified-name="user.lvrzName" />
                  </span>
                  <span class="lb-user-row__body">
                    <span class="lb-user-row__nameline">
                      <span class="lb-user-row__name" :class="{ 'is-vip': isVip(user) }">{{ displayName(user) }}</span>
                      <UserBadges :level="levelOf(user.experience)" :vip="isVip(user)" />
                    </span>
                    <span v-if="subTextOf(user)" class="lb-user-row__intro">{{ subTextOf(user) }}</span>
                    <span v-else class="lb-user-row__intro lb-user-row__intro--empty">还没有留下简介</span>
                  </span>
                  <span class="lb-user-row__score">
                    <b class="num">{{ scoreMainOf(user) }}</b>
                    <small v-if="scoreUnit">{{ scoreUnit }}</small>
                    <em v-if="scoreSubOf(user)">{{ scoreSubOf(user) }}</em>
                  </span>
                  <AppIcon class="lb-row__go" name="chevron" :size="15" />
                </NuxtLink>
              </li>
            </ol>

            <footer class="lb-board__foot">
              <span>已展示 {{ rows.length }} 位用户</span>
              <button v-if="more && !loading" class="lb-textbtn" type="button" @click="loadMore">
                加载更多
                <AppIcon name="down" :size="14" />
              </button>
              <span v-else class="lb-board__muted">排名按当前统计口径计算</span>
            </footer>
          </template>

          <div v-else class="lb-empty" :class="{ 'lb-empty--error': note }">
            <span class="lb-empty__icon" :class="{ 'lb-empty__icon--muted': note }">
              <AppIcon :name="note ? 'lock' : 'user'" :size="32" />
            </span>
            <p class="lb-kicker">{{ note ? 'UNAVAILABLE' : 'NO ENTRIES YET' }}</p>
            <h3>{{ emptyTitle }}</h3>
            <p class="lb-empty__lead">{{ emptyLead }}</p>
            <div class="lb-empty__acts">
              <button v-if="note" class="lb-btn lb-btn--primary" type="button" @click="pickTab('recommend')">
                看看推荐榜
              </button>
              <button v-else-if="isSnapshot && waitLine" class="lb-btn lb-btn--primary" type="button" @click="retry">
                刷新看看
              </button>
              <NuxtLink v-else class="lb-btn lb-btn--primary" to="/compose">去社区发帖</NuxtLink>
              <NuxtLink class="lb-btn lb-btn--ghost" to="/rank">看看作品榜</NuxtLink>
            </div>
          </div>
        </section>
      </section>

      <aside class="lb-rail" aria-label="用户榜说明">
        <section class="lb-card">
          <header class="lb-card__head">
            <span class="lb-card__icon"><AppIcon name="compass" :size="17" /></span>
            <h3>本榜看什么</h3>
          </header>
          <p class="lb-card__lead">{{ currentTab.desc }}。</p>
          <dl class="lb-mini-list">
            <div class="lb-mini-list__row">
              <dt>当前周期</dt>
              <dd>{{ isSnapshot ? periodLabel : '实时' }}</dd>
            </div>
            <div class="lb-mini-list__row">
              <dt>更新频率</dt>
              <dd>{{ isSnapshot ? '每日 00:00' : '实时统计' }}</dd>
            </div>
          </dl>
          <p class="lb-card__note">{{ rankNote }}</p>
          <button v-if="isSnapshot" class="lb-textbtn lb-card__footlink" type="button" @click="tipOpen = true">
            查看计算规则
            <AppIcon name="chevron" :size="13" />
          </button>
        </section>

        <section class="lb-card">
          <header class="lb-card__head">
            <span class="lb-card__icon"><AppIcon name="list" :size="17" /></span>
            <h3>切换榜单项</h3>
          </header>
          <div class="lb-rail-list">
            <button
              v-for="t in USER_RANK_TABS"
              :key="'rail' + t.key"
              class="lb-rail-link"
              :class="{ 'is-on': t.key === tabKey }"
              type="button"
              @click="pickTab(t.key)"
            >
              <span>{{ t.name }}</span>
              <AppIcon name="chevron" :size="14" />
            </button>
          </div>
        </section>

      </aside>
    </div>

    <div v-if="tipOpen" class="modal" role="dialog" aria-modal="true" :aria-label="tipTitle || '榜单说明'" @click.self="tipOpen = false">
      <div class="modal__card lb-modal">
        <p class="lb-kicker">HOW IT WORKS</p>
        <h2 class="modal__title">{{ tipTitle || '榜单说明' }}</h2>
        <ul class="modal__list">
          <li v-for="(line, i) in tipLines" :key="'utip' + i">{{ line }}</li>
        </ul>
        <button class="lb-btn lb-btn--primary" type="button" @click="tipOpen = false">知道了</button>
      </div>
    </div>
  </main>
</template>
