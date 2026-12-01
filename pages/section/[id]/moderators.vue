<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '圈子', to: '/sections' }, { label: sectionName, to: `/section/${id}` }, { label: '圈主列表' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">圈主列表</h1>
    </header>

    <p v-if="note" class="mlist__state">{{ note }}</p>
    <p v-else-if="!rows.length" class="mlist__state">这个圈子还没有圈主</p>

    <ul v-if="rows.length" class="mlist__rows">
      <li v-for="u in rows" :key="u.uid" class="mlist__row">
        <UserRow :user="u" />
      </li>
    </ul>
  </main>
</template>

<script setup lang="ts">
import type { StarModerator, StarSectionDetail, StarUser } from '~/types/starpro'

/**
 * 圈主列表。对齐 App `pages/forum/moderators.vue`：同一份
 * `SProForum/sectionInfo` 的 moderators，行内头像与昵称点进用户主页。
 */
definePageMeta({ key: route => route.path })

const route = useRoute()
const id = Number(route.params.id)
if (!Number.isFinite(id) || id <= 0) {
  throw createError({ statusCode: 404, statusMessage: '这个圈子不存在' })
}

const bff = useBff()
const { data: res } = await useAsyncData('section-moderators-' + id, () =>
  bff.get<{ code: number; msg?: string; data?: StarSectionDetail }>('/SProForum/sectionInfo', { id })
)

const sectionName = computed(() => String(res.value?.data?.name || '圈子详情'))
const note = computed(() =>
  res.value?.code === 1 ? '' : res.value?.msg || '圈主列表没取回来，稍后再试'
)
const rows = computed<StarUser[]>(() =>
  (res.value?.data?.moderators ?? [])
    .map((m: StarModerator) => m.userJson)
    .filter((u): u is StarUser => Boolean(u))
)

useHead({ title: '圈主列表 · ViceTable' })
</script>