<template>
  <main class="mlist">
    <header class="mlist__head">
      <NuxtLink class="mlist__back" to="/me">← 我的</NuxtLink>
      <h1 class="mlist__title">我的动态</h1>
    </header>

    <nav class="mlist__tabs" aria-label="动态类型">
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
      <li v-for="space in items" :key="space.id" class="mlist__row">
        <NuxtLink class="us-space__link" :to="`/space/${space.id}`">
          <SpaceItem :item="space" />
        </NuxtLink>
        <div class="mlist__acts">
          <button class="pill pill--quiet" type="button" :disabled="busyId === space.id" @click="remove(space)">
            {{ busyId === space.id ? '删除中' : '删除' }}
          </button>
        </div>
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
/** 我的动态。对齐 App `pages/space/mySpace.vue`（四个页签 + 删除）。 */
definePageMeta({ middleware: 'auth' })

const { type, tabs, list, busyId, remove, note: actionNote } = useMySpaces()
const { items, loading, done, loaded, note, more } = list

await list.reload()

useHead({ title: '我的动态 · ViceTable' })
</script>