<script setup lang="ts">
import { cutText, richToText } from '~/utils/richText'
import { firstGlyph } from '~/utils/text'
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
        <p class="crumb sch__crumb"><NuxtLink to="/">首页</NuxtLink> / <NuxtLink to="/#circles">圈子</NuxtLink></p>

        <div class="sch__row">
          <span class="sch__face">
            <img v-if="info?.pic" :src="info.pic" :alt="info.name" />
            <template v-else>{{ firstGlyph(info?.name, '圈') }}</template>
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
          <NuxtLink v-if="moderators.length" class="sch__mods" :to="`/user/${moderators[0]?.uid}`">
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
          <NuxtLink class="sch-tabs__rank" :to="`/rank?period=week&section=${id}`">本周榜单</NuxtLink>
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
          <NuxtLink class="pill pill--fill" :to="`/compose?section=${id}`">在这个圈子发帖</NuxtLink>
        </div>
      </div>
    </section>
  </main>
</template>