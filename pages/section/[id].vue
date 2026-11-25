<script setup lang="ts">
import { cutText, richToText } from '~/utils/richText'
import { SECTION_ORDERS } from '~/composables/useSectionDetail'

/** 取数与动作都在 useSectionDetail 里，这里只排版 */
const route = useRoute()
const section = await useSectionDetail(Number(route.params.id))
const {
  id,
  tab,
  busy,
  note,
  info,
  posts,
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

useHead(() => ({
  title: info.value ? info.value.name + ' · ViceTable' : '圈子 · ViceTable',
  meta: [{ name: 'description', content: richToText(info.value?.text || 'GTA6 社区圈子').slice(0, 120) }]
}))
</script>

<template>
  <main>
    <section class="sch">
      <img v-if="backSrc" class="sch__bg" :src="backSrc" :alt="info?.name || '圈子封面'" fetchpriority="high" />
      <div class="sch__scrim" />
      <div class="container sch__inner">
        <p class="crumb sch__crumb"><a href="/">首页</a> / <a href="/#circles">圈子</a></p>

        <div class="sch__row">
          <span class="sch__face">
            <img v-if="info?.pic" :src="info.pic" :alt="info.name" />
            <template v-else>{{ (info?.name || '圈').slice(0, 1) }}</template>
          </span>
          <div class="sch__intro">
            <h1>{{ info?.name || '圈子' }}</h1>
            <p class="lead sch__lead">{{ cutText(info?.text, 90) || '这个圈子的帖子都在下面。' }}</p>
          </div>
          <div class="sch__act">
            <button v-if="!joined" class="pill pill--fill nowrap" type="button" :disabled="busy" @click="toggleFollow">加入</button>
            <button v-else class="pill pill--quiet nowrap" type="button" :disabled="busy" @click="toggleFollow">已加入</button>
            <button v-if="signinOpen && !signed" class="pill nowrap" type="button" :disabled="busy" @click="doSignin">签到</button>
            <button v-else-if="signinOpen" class="pill pill--quiet nowrap" type="button" disabled>已签</button>
          </div>
        </div>

        <div class="sch__foot">
          <a v-if="moderators.length" class="sch__mods" :href="`/user/${moderators[0]?.uid}`">
            <span class="sch__avatars">
              <img v-for="m in moderators.slice(0, 4)" :key="'m' + m.uid" :src="m.userJson?.avatar || ''" :alt="m.userJson?.name || '圈主'" />
            </span>
            <span>{{ moderators.length }} 位圈主</span>
          </a>
          <p class="sch__nums">
            <span>{{ info?.postNum ?? total }} 条帖子</span>
            <span>签到 {{ signinDays }} 人</span>
            <span>{{ info?.followNum ?? 0 }} 人加入</span>
          </p>
        </div>

        <p v-if="note" class="sch__note">{{ note }}</p>
      </div>
    </section>

    <section class="section section--feed sch-feed">
      <div class="container">
        <div class="sch-tabs">
          <div class="sch-tabs__list">
            <button
              v-for="(o, i) in SECTION_ORDERS"
              :key="o.key"
              type="button"
              class="sch-tabs__btn"
              :class="{ 'is-on': i === tab }"
              :disabled="busy"
              @click="switchTab(i)"
            >
              {{ o.label }}
            </button>
          </div>
          <a class="sch-tabs__rank" :href="`/rank?period=week&section=${id}`">本周榜单</a>
        </div>

        <div v-if="topList.length" class="sch-top">
          <p class="sch-top__label">置顶</p>
          <PostCard v-for="p in topList" :key="'t' + p.id" :post="p" />
        </div>

        <div v-if="posts.length" class="pcs">
          <PostCard v-for="p in posts" :key="'p' + p.id" :post="p" />
        </div>
        <p v-else class="empty">这个圈子还没有帖子。第一帖留给你。</p>

        <div v-if="posts.length && !done" class="more-row">
          <button class="pill" type="button" :disabled="busy" @click="loadMore">{{ busy ? '等' : '更多' }}</button>
        </div>

        <div class="sch-send">
          <a class="pill pill--fill" :href="`/compose?section=${id}`">在这个圈子发帖</a>
        </div>
      </div>
    </section>
  </main>
</template>