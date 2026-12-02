<template>
  <main class="mlist">
    <PageCrumb :items="crumb" />
    <header class="mlist__head">
      <h1 class="mlist__title">{{ listLabel }}</h1>
    </header>

    <p v-if="loading && !loaded" class="mlist__state">正在取…</p>
    <p v-else-if="!items.length && note" class="mlist__state">{{ note }}</p>
    <p v-else-if="loaded && !items.length" class="mlist__state">暂时没有数据</p>

    <ul v-if="items.length" class="mlist__rows">
      <li v-for="row in items" :key="row.userJson.uid" class="mlist__row">
        <UserRow :user="row.userJson" origin="me-follows" />
      </li>
    </ul>

    <button v-if="items.length && !done" class="mlist__more" type="button" :disabled="loading" @click="more">
      {{ loading ? '正在加载' : '加载更多' }}
    </button>
    <p v-if="items.length && note" class="mlist__note">{{ note }}</p>
  </main>
</template>

<script setup lang="ts">
/** 关注列表。对齐 App `pages/user/followList.vue`（SProUsers/followList）。 */
definePageMeta({ middleware: 'uid-or-auth' })

const route = useRoute()
const target = Number(route.query.uid || 0)
const targetName = target ? await useUserName(target) : ref('')
/** 自己的关注用“我的关注”，看别人的关注才用“关注列表”。 */
const listLabel = computed(() => (target ? '关注列表' : '我的关注'))
const crumb = computed(() => [
  { label: '首页', to: '/' },
  ...(target
    ? [{ label: '用户' }, { label: targetName.value || '用户', to: `/user/${target}?from=user` }]
    : [{ label: '我的', to: '/me' }]),
  { label: listLabel.value },
])

const { list } = useUserFollowList('follow', target)
const { items, loading, done, loaded, note, more } = list

await list.reload()

useHead({ title: computed(() => `${listLabel.value} · ViceTable`) })
</script>