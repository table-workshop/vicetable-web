<template>
  <main class="mlist">
    <PageCrumb :items="crumb" />
    <header class="mlist__head">
      <h1 class="mlist__title">粉丝列表</h1>
    </header>

    <p v-if="loading && !loaded" class="mlist__state">正在取…</p>
    <p v-else-if="!items.length && note" class="mlist__state">{{ note }}</p>
    <p v-else-if="loaded && !items.length" class="mlist__state">暂时没有数据</p>

    <ul v-if="items.length" class="mlist__rows">
      <li v-for="row in items" :key="row.userJson.uid" class="mlist__row">
        <UserRow :user="row.userJson" origin="me-fans" />
      </li>
    </ul>

    <button v-if="items.length && !done" class="mlist__more" type="button" :disabled="loading" @click="more">
      {{ loading ? '正在加载' : '加载更多' }}
    </button>
    <p v-if="items.length && note" class="mlist__note">{{ note }}</p>
  </main>
</template>

<script setup lang="ts">
/**
 * 粉丝列表。对齐 App `pages/user/fanList.vue`（SProUsers/fanList）：
 * 看别人的粉丝匿名也能取，只有看自己的粉丝要登录。
 */
definePageMeta({ middleware: 'uid-or-auth' })

const route = useRoute()
/** 从主页点粉丝数字进来会带 uid；不带就是看自己的 */
const target = Number(route.query.uid || 0)
const targetName = target ? await useUserName(target) : ref('')
const crumb = computed(() => [
  { label: '首页', to: '/' },
  ...(target
    ? [{ label: '用户' }, { label: targetName.value || '用户', to: `/user/${target}?from=user` }]
    : [{ label: '我的', to: '/me' }]),
  { label: '粉丝列表' },
])

const { list } = useUserFollowList('fan', target)
const { items, loading, done, loaded, note, more } = list

await list.reload()

useHead({ title: '粉丝列表 · ViceTable' })
</script>