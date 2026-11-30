<template>
  <main class="hub">
    <section class="page-head">
      <div class="container">
        <p class="crumb"><NuxtLink to="/">首页</NuxtLink> / 圈子</p>
        <p class="eyebrow">COMMUNITIES</p>
        <h1>所有圈子</h1>
        <p class="page-head__lead">按兴趣分组。加入圈子后，它的新主题会出现在你的关注动态里。</p>
      </div>
    </section>

    <div class="container hub-layout">
      <div class="hub-main">
        <p v-if="pending && !groups.length" class="hub__state">正在取圈子…</p>
        <p v-else-if="!groups.length" class="hub__state">{{ note || '暂时没有数据' }}</p>

        <section v-for="group in groups" :key="group.id" class="hub__group">
          <header class="hub__grouphead">
            <h2 class="hub__groupname">{{ group.name }}</h2>
            <span class="hub__groupnum">{{ group.subList.length }} 个圈子</span>
          </header>
          <ul class="hub__rows">
            <li v-for="section in group.subList" :key="section.id" class="hub__row">
              <NuxtLink
                class="hub__face"
                :to="`/section/${section.id}`"
                :style="section.pic ? { backgroundImage: `url(${section.pic})` } : {}"
              >
                <template v-if="!section.pic">{{ firstGlyph(section.name, '圈') }}</template>
              </NuxtLink>
              <NuxtLink class="hub__body" :to="`/section/${section.id}`">
                <span class="hub__name">{{ section.name }}</span>
                <span class="hub__desc">{{ cutText(section.text, 90) || '进入圈子看看大家在聊什么。' }}</span>
                <span class="hub__meta">
                  <span>{{ section.postNum || 0 }} 主题</span>
                  <span>{{ section.followNum || 0 }} 成员</span>
                </span>
              </NuxtLink>
              <button
                class="pill"
                :class="Number(section.isFollow || 0) === 1 ? 'pill--quiet' : 'pill--fill'"
                type="button"
                :disabled="busyId === section.id"
                @click="toggleFollow(section)"
              >
                {{ Number(section.isFollow || 0) === 1 ? '已加入' : '加入' }}
              </button>
            </li>
          </ul>
        </section>

        <p v-if="note && groups.length" class="hub__note">{{ note }}</p>
      </div>

      <aside class="hub-aside">
        <section class="side-card">
          <div class="side-card__head"><h3>社区数据</h3></div>
          <dl class="hub-stats">
            <div><dt>圈子</dt><dd>{{ totalSections }}</dd></div>
            <div><dt>主题</dt><dd>{{ totalPosts }}</dd></div>
            <div><dt>成员</dt><dd>{{ totalMembers }}</dd></div>
          </dl>
        </section>
        <section class="side-card">
          <div class="side-card__head"><h3>圈子怎么用</h3></div>
          <ul class="hub-tips">
            <li>加入圈子，关注它的新主题。</li>
            <li>在圈子里发帖时，帖子会归到这个圈子。</li>
            <li>圈子签到会记录在圈子详情页。</li>
          </ul>
        </section>
        <section class="side-card side-card--cta">
          <p class="eyebrow">START A THREAD</p>
          <h3>发一个主题</h3>
          <p class="side-card__desc">选一个圈子，把你想聊的开场白写下来。</p>
          <NuxtLink class="btn btn--primary" to="/compose">去发帖</NuxtLink>
        </section>
      </aside>
    </div>
  </main>
</template>

<script setup lang="ts">
/**
 * 圈子总览。对齐 App `pages/forum/section.vue`：按父圈子分组，行是封面/名字/简介/帖子数/成员，
 * 右侧加入/退出；取数与加入/退出在 `useSectionList`。
 */
import { cutText } from '~/utils/richText'
import { firstGlyph } from '~/utils/text'

const { groups, pending, busyId, note, load, toggleFollow } = useSectionList()

await load()

const all = computed(() => groups.value.flatMap(g => g.subList))
const totalSections = computed(() => all.value.length)
const totalPosts = computed(() => all.value.reduce((n, s) => n + Number(s.postNum || 0), 0))
const totalMembers = computed(() => all.value.reduce((n, s) => n + Number(s.followNum || 0), 0))

useHead({ title: '所有圈子 · ViceTable' })
</script>
