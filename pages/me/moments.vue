<template>
  <main class="mlist">
    <PageCrumb :items="[{ label: '首页', to: '/' }, { label: '我的', to: '/me' }, { label: '我的动态' }]" />
    <header class="mlist__head">
      <h1 class="mlist__title">我的动态</h1>
    </header>

    <nav class="mlist__tabs" aria-label="动态状态">
      <button
        v-for="t in tabs"
        :key="t.type"
        class="mlist__tab"
        :class="{ 'is-active': type === t.type }"
        type="button"
        @click="type = t.type"
      >
        {{ t.label }}
      </button>
    </nav>

    <p v-if="loading && !loaded" class="mlist__state">正在取…</p>
    <p v-else-if="!items.length && note" class="mlist__state">{{ note }}</p>
    <p v-else-if="loaded && !items.length" class="mlist__state">暂时没有数据</p>

    <ul v-if="items.length" class="mlist__rows">
      <li v-for="space in items" :key="space.id">
        <MomentRow :item="space" :names="mentionNames" :busy="busyId === Number(space.id)" origin="me-moments" @remove="remove(space)" />
      </li>
    </ul>

    <button v-if="items.length && !done" class="mlist__more" type="button" :disabled="loading" @click="more">
      {{ loading ? '正在加载' : '加载更多' }}
    </button>
    <p v-if="items.length && note" class="mlist__note">{{ note }}</p>
    <p v-if="actionNote" class="mlist__note">{{ actionNote }}</p>
  </main>
</template>

<script setup lang="ts">
/** 我的动态。对齐 App `pages/space/mySpace.vue`（待审核/已发布/已锁定 + 删除）。 */
definePageMeta({ middleware: 'auth' })

const { type, tabs, list, busyId, remove, note: actionNote } = useMySpaces()
const { items, loading, done, loaded, note, more } = list
const { names: mentionNames, hydrate: hydrateMentions } = useSpaceMentionNames(() => items.value)

await list.reload()
await hydrateMentions()

useHead({ title: '我的动态 · ViceTable' })
</script>