<template>
  <main class="hub">
    <section class="page-head">
      <div class="container">
        <p class="crumb"><NuxtLink to="/">首页</NuxtLink> / 圈子</p>
        <h1>所有圈子</h1>
      </div>
    </section>

    <section class="section section--tight">
      <div class="container">
        <p v-if="pending && !groups.length" class="hub__state">正在取圈子…</p>
        <p v-else-if="!groups.length" class="hub__state">{{ note || '暂时没有数据' }}</p>

        <div v-for="group in groups" :key="group.id" class="hub__group">
          <h2 class="hub__groupname">{{ group.name }}</h2>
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
                <span class="hub__num">{{ section.postNum || 0 }} 帖子</span>
              </NuxtLink>
              <button
                class="pill"
                :class="Number(section.isFollow || 0) === 1 ? 'pill--quiet' : 'pill--fill'"
                type="button"
                :disabled="busyId === section.id"
                @click="toggleFollow(section)"
              >
                {{ Number(section.isFollow || 0) === 1 ? '退出' : '加入' }}
              </button>
            </li>
          </ul>
        </div>

        <p v-if="note && groups.length" class="hub__note">{{ note }}</p>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
/**
 * 圈子总览。对齐 App `pages/forum/section.vue`（type 0 浏览态）：
 * 按父圈子分组，行是封面 + 名字 + 帖子数，右侧加入/退出；点行去圈子详情。
 * 取数与加入/退出在 `useSectionList`，页面只负责摆版面。
 */
import { firstGlyph } from '~/utils/text'

const { groups, pending, busyId, note, load, toggleFollow } = useSectionList()

await load()

useHead({ title: '所有圈子 · ViceTable' })
</script>